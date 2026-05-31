/**
 * Global PondMonitorContext
 * 
 * - Maintains per-pond isolated state
 * - Firebase listeners persist across navigation (never unmount while user is logged in)
 * - Alerts fire ONLY on real status transitions, with deduplication
 * - 3-tier status: ONLINE / DELAY / OFFLINE
 */
import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from "react";
import { ref, onValue, push, set } from "firebase/database";
import { db } from "@/lib/firebase";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { getConnectionStatus, ConnectionStatus, getServerTime } from "@/lib/pondConnectivity";
import { playAlertBeep, playChimeSound, startDangerSiren, stopDangerSiren, vibrateShort } from "@/lib/audioAlerts";
import { triggerNotification } from "@/lib/fcm";
import { isNativeApp, sendLocalAlarmNotification } from "@/lib/nativeNotifications";
import { Schedule } from "@/types/pond";

export interface PondState {
  pondId: string;
  pondName: string;
  lastSeen: number | null;
  powerState: boolean;
  lightState: boolean;
  motorState: boolean;
  rssi: number | null;
  status: ConnectionStatus;
  isAlertSilenced: boolean;
  schedules: Schedule[];
  deviceModes: {
    power: "auto" | "manual";
    light: "auto" | "manual";
    motor: "auto" | "manual";
  };
}

interface PondMonitorContextType {
  pondStates: Record<string, PondState>;
  now: number;
  setDeviceState: (pondId: string, device: "power" | "light" | "motor", newState: boolean, modeLabel?: string) => Promise<void>;
  setDeviceMode: (pondId: string, device: "power" | "light" | "motor", mode: "auto" | "manual") => Promise<void>;
}

const PondMonitorContext = createContext<PondMonitorContextType>({
  pondStates: {},
  now: getServerTime(),
  setDeviceState: async () => {},
  setDeviceMode: async () => {},
});

export const usePondMonitor = () => useContext(PondMonitorContext);

// Alert state tracking - module-level so it survives re-renders
const alertFired = new Map<string, boolean>();
const lastAlertTime = new Map<string, number>();
const ALERT_DEBOUNCE_MS = 10000; // 10s debounce

const canFireAlert = (key: string): boolean => {
  const now = Date.now();
  const last = lastAlertTime.get(key) || 0;
  if (now - last < ALERT_DEBOUNCE_MS) return false;
  lastAlertTime.set(key, now);
  return true;
};

const safeBooleanUpdate = (prev: boolean, val: unknown) => {
  return typeof val === "boolean" ? val : prev;
};

const safeLastSeenUpdate = (prev: number | null, val: unknown) => {
  return typeof val === "number" && val > 0 ? val : prev;
};

export const PondMonitorProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [pondStates, setPondStates] = useState<Record<string, PondState>>({});
  const [now, setNow] = useState(getServerTime());
  const prevStatusRef = useRef<Record<string, ConnectionStatus>>({});
  const initializedPondsRef = useRef<Set<string>>(new Set());
  const pondIdsRef = useRef<string[]>([]);
  const unsubsRef = useRef<(() => void)[]>([]);
  const activeSirensRef = useRef<Set<string>>(new Set());
  const hasInitialDataRef = useRef<Record<string, boolean>>({});
  const lastUpdateRef = useRef<Record<string, number>>({});
  const firebaseConnectedRef = useRef<boolean>(true);
  const gracePeriodUntilRef = useRef<number>(0);
  const stableConnectionUntilRef = useRef<number>(0); // New: prevents offline alerts until connection is stable

  // Single global interval for time refresh
  useEffect(() => {
    const interval = setInterval(() => setNow(getServerTime()), 5000);
    return () => clearInterval(interval);
  }, []);

  // Listen to Firebase connectivity state to prevent false offlines on wake/network drops
  useEffect(() => {
    const connectedRef = ref(db, ".info/connected");
    const unsub = onValue(connectedRef, (snap) => {
      const isConnected = snap.val() === true;
      firebaseConnectedRef.current = isConnected;
      if (isConnected) {
        // Give a generous 12-second grace period for data to sync before allowing offline status
        const stableTime = Date.now() + 12000;
        gracePeriodUntilRef.current = stableTime;
        stableConnectionUntilRef.current = stableTime;
        // Force an immediate status recalculation so UI shows Online faster
        setNow(Date.now());
      } else {
        // When disconnected, extend grace period so we don't snap to offline immediately on reconnect
        gracePeriodUntilRef.current = Date.now() + 5000;
      }
    });

    let appStateUnsub: any = null;
    if (typeof window !== "undefined") {
      import('@capacitor/app').then(({ App }) => {
        App.addListener('appStateChange', ({ isActive }) => {
          if (isActive) {
            // Give a 12-second stable-connection grace period when app wakes up
            const stableTime = Date.now() + 12000;
            gracePeriodUntilRef.current = stableTime;
            stableConnectionUntilRef.current = stableTime;
            setNow(getServerTime());
          }
        }).then(listener => {
          appStateUnsub = listener;
        });
      }).catch(() => {});
    }

    return () => {
      unsub();
      if (appStateUnsub) appStateUnsub.remove();
    };
  }, []);

  // Listen to user's ponds list and set up per-pond listeners
  useEffect(() => {
    if (!user) {
      // Cleanup on logout
      unsubsRef.current.forEach(u => u());
      unsubsRef.current = [];
      setPondStates({});
      prevStatusRef.current = {};
      initializedPondsRef.current.clear();
      pondIdsRef.current = [];
      return;
    }

    const pondsRef = ref(db, "/ponds");
    const pondsUnsub = onValue(pondsRef, (snap) => {
      const data = snap.val();
      if (!data) {
        setPondStates({});
        return;
      }

      const userPondIds = Object.entries(data)
        .filter(([_, val]: [string, any]) => val?.ownerUID === user.uid)
        .map(([id]) => id);

      // Check if pond list changed
      const prevIds = pondIdsRef.current;
      const sameIds = prevIds.length === userPondIds.length && prevIds.every((id, i) => id === userPondIds[i]);
      if (sameIds) {
        // Update pond names from snapshot without re-subscribing
        setPondStates(prev => {
          const next = { ...prev };
          for (const id of userPondIds) {
            const pondData = data[id];
            if (next[id]) {
              next[id] = { ...next[id], pondName: pondData?.pondName || "Pond" };
            }
          }
          return next;
        });
        return;
      }

      pondIdsRef.current = userPondIds;

      // Cleanup old per-pond listeners
      unsubsRef.current.forEach(u => u());
      unsubsRef.current = [];

      // Initialize state for each pond — carry over any live state already known
      // so the root /ponds snapshot (which can be stale) NEVER overwrites real values.
      const initialStates: Record<string, PondState> = {};
      for (const id of userPondIds) {
        const pondData = data[id];
        // Prefer already-live state values (set by dedicated per-pond listeners u1-u10)
        // Only fall back to the root snapshot value when we have nothing yet.
        const existing = pondStates[id]; // existing live state (may be undefined on first load)

        const snapshotLastSeen = typeof pondData?.gateway?.lastSeen === "number" && pondData.gateway.lastSeen > 0
          ? pondData.gateway.lastSeen
          : null;

        const liveLastSeen = existing?.lastSeen ?? snapshotLastSeen;
        const liveStatus = existing?.status ?? getConnectionStatus(snapshotLastSeen);

        initialStates[id] = {
          pondId: id,
          pondName: pondData?.pondName || "Pond",
          lastSeen: liveLastSeen,
          powerState: existing?.powerState ?? (pondData?.gateway?.relays?.power?.state === true),
          lightState: existing?.lightState ?? (pondData?.gateway?.relays?.light?.state === true),
          motorState: existing?.motorState ?? (pondData?.gateway?.relays?.generator?.state === true),
          rssi: existing?.rssi ?? (pondData?.gateway?.wifiRSSI ?? null),
          status: liveStatus,
          isAlertSilenced: existing?.isAlertSilenced ?? (pondData?.status?.isAlertSilenced === true),
          schedules: existing?.schedules ?? Object.entries(pondData?.schedules || {}).map(([sid, val]: [string, any]) => ({ id: sid, ...val })),
          deviceModes: {
            power: existing?.deviceModes?.power ?? (pondData?.gateway?.relays?.power?.mode || "manual"),
            light: existing?.deviceModes?.light ?? (pondData?.gateway?.relays?.light?.mode || "manual"),
            motor: existing?.deviceModes?.motor ?? (pondData?.gateway?.relays?.generator?.mode || "manual"),
          },
        };
      }
      setPondStates(initialStates);

      // Set up per-pond listeners
      for (const pondId of userPondIds) {
        const basePath = `ponds/${pondId}`;

        const u1 = onValue(ref(db, `${basePath}/gateway/lastSeen`), (s) => {
          const val = s.val();
          const isValidTimestamp = typeof val === "number" && val > 0;
          if (isValidTimestamp) {
            hasInitialDataRef.current[pondId] = true;
          }
          setPondStates(prev => {
            const newLastSeen = safeLastSeenUpdate(prev[pondId]?.lastSeen ?? null, val);
            
            let newStatus = prev[pondId]?.status ?? "offline";
            if (isValidTimestamp) {
              const calculatedStatus = getConnectionStatus(newLastSeen);
              const isInGracePeriod = Date.now() < gracePeriodUntilRef.current;
              
              if (calculatedStatus === "offline" && isInGracePeriod && prev[pondId]?.status === "online") {
                newStatus = "online";
              } else {
                newStatus = calculatedStatus;
              }
            }
            
            return {
              ...prev,
              [pondId]: { ...prev[pondId], lastSeen: newLastSeen, status: newStatus },
            };
          });
        });

        const u2 = onValue(ref(db, `${basePath}/gateway/relays/power/state`), (s) => {
          setPondStates(prev => ({
            ...prev,
            [pondId]: { ...prev[pondId], powerState: safeBooleanUpdate(prev[pondId]?.powerState ?? false, s.val()) },
          }));
        });

        const u3 = onValue(ref(db, `${basePath}/gateway/relays/light/state`), (s) => {
          setPondStates(prev => ({
            ...prev,
            [pondId]: { ...prev[pondId], lightState: safeBooleanUpdate(prev[pondId]?.lightState ?? false, s.val()) },
          }));
        });

        const u4 = onValue(ref(db, `${basePath}/gateway/relays/generator/state`), (s) => {
          setPondStates(prev => ({
            ...prev,
            [pondId]: { ...prev[pondId], motorState: safeBooleanUpdate(prev[pondId]?.motorState ?? false, s.val()) },
          }));
        });

        const u5 = onValue(ref(db, `${basePath}/gateway/wifiRSSI`), (s) => {
          setPondStates(prev => ({
            ...prev,
            [pondId]: { ...prev[pondId], rssi: s.val() !== null && s.val() !== undefined ? s.val() : prev[pondId]?.rssi },
          }));
        });

        const u6 = onValue(ref(db, `${basePath}/status/isAlertSilenced`), (s) => {
          setPondStates(prev => ({
            ...prev,
            [pondId]: { ...prev[pondId], isAlertSilenced: safeBooleanUpdate(prev[pondId]?.isAlertSilenced ?? false, s.val()) },
          }));
        });

        const u7 = onValue(ref(db, `${basePath}/schedules`), (s) => {
          const sData = s.val();
          const sList = sData ? Object.entries(sData).map(([sid, val]: [string, any]) => ({ id: sid, ...val })) : [];
          setPondStates(prev => ({
            ...prev,
            [pondId]: { ...prev[pondId], schedules: sList },
          }));
        });

        const u8 = onValue(ref(db, `${basePath}/gateway/relays/power/mode`), (s) => {
          setPondStates(prev => ({
            ...prev,
            [pondId]: {
              ...prev[pondId],
              deviceModes: { ...prev[pondId]?.deviceModes, power: s.val() || "manual" }
            },
          }));
        });

        const u9 = onValue(ref(db, `${basePath}/gateway/relays/light/mode`), (s) => {
          setPondStates(prev => ({
            ...prev,
            [pondId]: {
              ...prev[pondId],
              deviceModes: { ...prev[pondId]?.deviceModes, light: s.val() || "manual" }
            },
          }));
        });

        const u10 = onValue(ref(db, `${basePath}/gateway/relays/generator/mode`), (s) => {
          setPondStates(prev => ({
            ...prev,
            [pondId]: {
              ...prev[pondId],
              deviceModes: { ...prev[pondId]?.deviceModes, motor: s.val() || "manual" }
            },
          }));
        });

        unsubsRef.current.push(u1, u2, u3, u4, u5, u6, u7, u8, u9, u10);
      }
    });

    return () => {
      pondsUnsub();
      unsubsRef.current.forEach(u => u());
      unsubsRef.current = [];
    };
  }, [user]);

  // Status updater - primarily driven by the 'now' tick to handle timeouts
  useEffect(() => {
    if (!user) return;

    setPondStates(prev => {
      const next = { ...prev };
      let changed = false;

      for (const pondId of Object.keys(next)) {
        const pond = next[pondId];
        if (!pond) continue;

        // Only use now-tick for offline detection (device stopped heartbeating)
        // Status is set immediately on heartbeat receipt in the u1 listener
        // Only evaluate offline if connection is confirmed stable
        const isInGracePeriod = Date.now() < gracePeriodUntilRef.current;
        const isConnectionStable = Date.now() > stableConnectionUntilRef.current;
        const canEvaluateOffline = firebaseConnectedRef.current && !isInGracePeriod && isConnectionStable;

        const newStatus = (hasInitialDataRef.current[pondId] && canEvaluateOffline)
          ? getConnectionStatus(pond.lastSeen, now)
          : pond.status;

        if (pond.status !== newStatus) {
          next[pondId] = { ...pond, status: newStatus };
          changed = true;
        }
      }

      return changed ? next : prev;
    });
  }, [now, user]);

  // Transition tracking for side effects
  const lastKnownStatusRef = useRef<Record<string, ConnectionStatus | "unknown">>({});
  const lastCriticalStateRef = useRef<Record<string, {power: boolean, light: boolean, motor: boolean}>>({});

  const offlineCommandQueueRef = useRef<{pondId: string, device: "power"|"light"|"motor", newState: boolean, modeLabel: string}[]>([]);

  // Centralized Device Control
  const setDeviceState = async (pondId: string, device: "power" | "light" | "motor", newState: boolean, modeLabel = "Manual") => {
    const throttleKey = `${pondId}-${device}`;
    if (Date.now() - (lastUpdateRef.current[throttleKey] || 0) < 300) return;
    lastUpdateRef.current[throttleKey] = Date.now();

    const pond = pondStates[pondId];
    if (pond?.status === "offline") {
      if (modeLabel === "Manual") {
        toast.error("The power is currently off", {
          description: "Device is offline",
          duration: 5000,
        });
      }
      offlineCommandQueueRef.current.push({ pondId, device, newState, modeLabel });
      return; // Do not execute write now
    }

    const relayName = device === "motor" ? "generator" : device;
    const path = `ponds/${pondId}/gateway/relays/${relayName}`;
    
    // Command Reliability & Offline Queue
    // We update Firebase first.
    try {
      await set(ref(db, `${path}/state`), newState);
      
      // Timer logic
      if (device === "power" || device === "motor") {
        if (newState) {
          await set(ref(db, `${path}/startedAt`), Date.now());
        } else {
          await set(ref(db, `${path}/startedAt`), null);
        }
      }

      // Logging
      const deviceLabel = device === "power" ? "Aerator" : device.charAt(0).toUpperCase() + device.slice(1);
      push(ref(db, `ponds/${pondId}/eventLogs`), {
        type: "power",
        message: `${deviceLabel} turned ${newState ? "ON" : "OFF"} (${modeLabel})`,
        timestamp: Date.now(),
      });

      // ==========================================
      // ATS INTERLOCK RULE
      // ==========================================
      if (newState === true) {
        if (device === "power" && pond.motorState === true) {
          // If Aerator turned ON, ensure Generator is OFF
          await set(ref(db, `ponds/${pondId}/gateway/relays/generator/state`), false);
          await set(ref(db, `ponds/${pondId}/gateway/relays/generator/startedAt`), null);
          push(ref(db, `ponds/${pondId}/eventLogs`), {
            type: "power",
            message: `Motor/Generator turned OFF (Interlock Rule)`,
            timestamp: Date.now(),
          });
          if (modeLabel === "Manual") toast.warning("Generator turned OFF due to interlock rule.");
        } else if (device === "motor" && pond.powerState === true) {
          // If Generator turned ON, ensure Aerator is OFF
          await set(ref(db, `ponds/${pondId}/gateway/relays/power/state`), false);
          await set(ref(db, `ponds/${pondId}/gateway/relays/power/startedAt`), null);
          push(ref(db, `ponds/${pondId}/eventLogs`), {
            type: "power",
            message: `Aerator turned OFF (Interlock Rule)`,
            timestamp: Date.now(),
          });
          if (modeLabel === "Manual") toast.warning("Aerator turned OFF due to interlock rule.");
        }
      }
      // ==========================================
      
    } catch (e) {
      console.error("Failed to update device state", e);
      // Let standard offline queue handle it or ignore since Firebase SDK handles its own offline queue for `set`.
      // Firebase automatically queues writes when offline and syncs when online. 
    }
  };

  const setDeviceMode = async (pondId: string, device: "power" | "light" | "motor", mode: "auto" | "manual") => {
    const pond = pondStates[pondId];
    if (pond?.status === "offline") {
      toast.error("The power is currently off", {
        description: "Device is offline",
        duration: 5000,
      });
      return;
    }
    const relayName = device === "motor" ? "generator" : device;
    await set(ref(db, `ponds/${pondId}/gateway/relays/${relayName}/mode`), mode);
  };

  const isScheduleActive = (schedules: Schedule[], deviceType: string) => {
    const d = new Date();
    const currentMinutes = d.getHours() * 60 + d.getMinutes();
    const currentDay = d.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();

    return schedules.some(schedule => {
      if (!schedule.enabled || schedule.device !== deviceType) return false;
      
      switch (schedule.repeat) {
        case "daily": break;
        case "custom":
          if (!schedule.customDays?.includes(currentDay as string)) return false;
          break;
        default: break;
      }

      if (!schedule.startTime || !schedule.stopTime) return false;

      const [startHours, startMinutes] = schedule.startTime.split(':').map(Number);
      const [stopHours, stopMinutes] = schedule.stopTime.split(':').map(Number);
      const startTotalMinutes = startHours * 60 + startMinutes;
      const stopTotalMinutes = stopHours * 60 + stopMinutes;

      if (startTotalMinutes <= stopTotalMinutes) {
        return currentMinutes >= startTotalMinutes && currentMinutes < stopTotalMinutes;
      } else {
        return currentMinutes >= startTotalMinutes || currentMinutes < stopTotalMinutes;
      }
    });
  };

  // Global Scheduler - Runs as long as the app is open
  useEffect(() => {
    if (!user || Object.keys(pondStates).length === 0) return;

    const checkSchedules = async () => {
      const d = new Date();
      const currentMinutes = d.getHours() * 60 + d.getMinutes();

      for (const pondId in pondStates) {
        const pond = pondStates[pondId];
        if (!pond) continue;

        const devs: ("power" | "light" | "motor")[] = ["power", "light", "motor"];
        for (const dev of devs) {
          const mode = pond.deviceModes?.[dev];
          if (mode !== "auto") continue;

          const scheduleDeviceName = dev === "power" ? "aerator" : dev;
          const isActive = isScheduleActive(pond.schedules, scheduleDeviceName);
          const currentState = dev === "power" ? pond.powerState : dev === "light" ? pond.lightState : pond.motorState;

          if (isActive && !currentState) {
            await setDeviceState(pondId, dev, true, "Auto");
          } else if (!isActive && currentState) {
            await setDeviceState(pondId, dev, false, "Auto");
          }
        }


      }
    };

    const interval = setInterval(checkSchedules, 30000);
    checkSchedules();
    return () => clearInterval(interval);
  }, [user, pondStates]);

  // Side-effect controller - handles sounds, sirens, and notifications
  useEffect(() => {
    if (!user) return;
    const uid = user.uid;

    for (const pondId in pondStates) {
      const pond = pondStates[pondId];
      if (!pond) continue;

      const prevStatus = lastKnownStatusRef.current[pondId] ?? "unknown";
      const newStatus = pond.status;
      
      // CRITICAL ALERT CONDITION: Offline while any device is ON
      const isCritical = newStatus === "offline" && (pond.powerState || pond.lightState || pond.motorState);
      const shouldSound = isCritical && !pond.isAlertSilenced;
      const isCurrentlySirening = activeSirensRef.current.has(pondId);

      // --- STATUS TRANSITION NOTIFICATIONS ---
      if (prevStatus !== newStatus && prevStatus !== "unknown") {
        if (newStatus === "offline") {
          lastCriticalStateRef.current[pondId] = {
            power: pond.powerState,
            light: pond.lightState,
            motor: pond.motorState
          };
          const title = isCritical ? `🚨 CRITICAL: ${pond.pondName}` : `⚠️ Offline: ${pond.pondName}`;
          const message = isCritical 
            ? "SYSTEM OFFLINE / POWER FAILURE — Action Required"
            : "Device has lost connectivity.";
          
          triggerNotification(title, message, {
            tag: `alert-${pondId}`,
            requireInteraction: isCritical,
          });

          if (isNativeApp() && isCritical) {
            sendLocalAlarmNotification(title, message, pondId);
          }

          if (canFireAlert(`${pondId}:alert`)) {
            push(ref(db, `users/${uid}/notifications`), {
              type: isCritical ? "danger" : "warning",
              message: `${title} — ${message}`,
              timestamp: Date.now(),
              read: false,
              pondId,
            });
          }
        } else if (newStatus === "online" && prevStatus === "offline") {
          playChimeSound();
          triggerNotification('✅ System Restored', `${pond.pondName} is back Online`, { tag: `alert-${pondId}` });

          if (canFireAlert(`${pondId}:online`)) {
            push(ref(db, `users/${uid}/notifications`), {
              type: "success",
              message: `✅ System Restored — ${pond.pondName} is back Online`,
              timestamp: Date.now(),
              read: false,
              pondId,
            });
          }

          // Auto-Restore devices that were ON when the system died
          const prevStates = lastCriticalStateRef.current[pondId];
          if (prevStates) {
            if (prevStates.power) setDeviceState(pondId, "power", true, "Auto-Restore");
            if (prevStates.light) setDeviceState(pondId, "light", true, "Auto-Restore");
            if (prevStates.motor) setDeviceState(pondId, "motor", true, "Auto-Restore");
            delete lastCriticalStateRef.current[pondId];
          }

          // Flush offline commands (will override auto-restore if user clicked during offline)
          const queue = offlineCommandQueueRef.current.filter(cmd => cmd.pondId === pondId);
          offlineCommandQueueRef.current = offlineCommandQueueRef.current.filter(cmd => cmd.pondId !== pondId);
          for (const cmd of queue) {
            setDeviceState(cmd.pondId, cmd.device, cmd.newState, cmd.modeLabel);
          }
        }
      }

      // --- SIREN CONTROL ---
      if (shouldSound && !isCurrentlySirening) {
        activeSirensRef.current.add(pondId);
        startDangerSiren(pondId);
      }

      // Stop if: Device back online OR silenced OR all devices turned off manually
      const isOnline = newStatus === "online";
      if ((isOnline || pond.isAlertSilenced || (!pond.powerState && !pond.lightState && !pond.motorState)) && isCurrentlySirening) {
        activeSirensRef.current.delete(pondId);
        stopDangerSiren(pondId);
      }

      // --- RELIABLE SILENCE CLEARING ---
      // If pond is online, any previous offline-silence MUST be cleared for next time
      if (isOnline && pond.isAlertSilenced) {
        set(ref(db, `ponds/${pondId}/status/isAlertSilenced`), false);
      }

      // Update transition ref
      lastKnownStatusRef.current[pondId] = newStatus;
    }
  }, [user, pondStates]);

  return (
    <PondMonitorContext.Provider value={{ pondStates, now, setDeviceState, setDeviceMode }}>
      {children}
    </PondMonitorContext.Provider>
  );
};
