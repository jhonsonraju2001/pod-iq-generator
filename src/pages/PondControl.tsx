import React, { useEffect, useState, useMemo, useRef, useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ref, onValue, set, remove, push } from "firebase/database";
import { db } from "@/lib/firebase";
import { ChevronRight, Activity, X } from "lucide-react";

import PondHeader from "@/components/pond/PondHeader";
import AeratorControl from "@/components/pond/AeratorControl";
import LightControl from "@/components/pond/LightControl";
import MotorControl from "@/components/pond/MotorControl";
import DevicePanel from "@/components/pond/DevicePanel";
import YesterdayUsage from "@/components/pond/YesterdayUsage";
import WeeklyAnalytics from "@/components/pond/WeeklyAnalytics";
import ScheduleSection from "@/components/pond/ScheduleSection";
import EventLogSection from "@/components/pond/EventLogSection";
import RechargeStatusCard from "@/components/RechargeStatusCard";
import PowerStatusCard from "@/components/pond/PowerStatusCard";
import WifiStatusCard from "@/components/pond/WifiStatusCard";
import { Schedule } from "@/types/pond";
import { usePondMonitor } from "@/contexts/PondMonitorContext";

interface EventLog {
  id: string;
  type: string;
  message: string;
  timestamp: number;
}

type DeviceMode = "auto" | "manual";

const PondControl = () => {
  const { pondId } = useParams<{ pondId: string }>();
  const navigate = useNavigate();
  const { pondStates, now, setDeviceState, setDeviceMode } = usePondMonitor();
  const pondState = pondStates[pondId || ""];

  const [pondName, setPondName] = useState("");
  const [location, setLocation] = useState("");
  const [heartbeat, setHeartbeat] = useState<number>(0);
  const [linkedAt, setLinkedAt] = useState<number>(0);
  
  const power = pondState?.powerState ?? false;
  const light = pondState?.lightState ?? false;
  const motor = pondState?.motorState ?? false;
  const powerMode = pondState?.deviceModes?.power ?? "manual";
  const lightMode = pondState?.deviceModes?.light ?? "manual";
  const motorMode = pondState?.deviceModes?.motor ?? "manual";
  const schedules = pondState?.schedules ?? [];

  const [showAddSchedule, setShowAddSchedule] = useState(false);
  const [startTime, setStartTime] = useState("");
  const [stopTime, setStopTime] = useState("");
  const [device, setDevice] = useState<"aerator" | "light" | "motor">("aerator");
  const [repeat, setRepeat] = useState<"once" | "daily" | "custom">("daily");
  const [customDays, setCustomDays] = useState<("monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday" | "sunday")[]>([]);
  const [powerSending, setPowerSending] = useState(false);
  const [lightSending, setLightSending] = useState(false);
  const [motorSending, setMotorSending] = useState(false);
  
  const [eventLogs, setEventLogs] = useState<EventLog[]>([]);
  const [allEventLogs, setAllEventLogs] = useState<EventLog[]>([]);
  const [showSystemStatus, setShowSystemStatus] = useState(false);

  // Status from global context — per-pond isolated
  const isOnline = pondState?.status === "online";
  const isOffline = !isOnline;

  // Power failure detection is handled by PowerStatusCard component
  // Do NOT duplicate alerts here

  // Auto recovery when device comes back online - moved to end to avoid function declaration order issues

  // Aerator elapsed timer
  const [aeratorElapsed, setAeratorElapsed] = useState(0);
  const [aeratorStartTime, setAeratorStartTime] = useState<number | null>(null);

  useEffect(() => {
    if (!pondId) return;
    const startRef = ref(db, `ponds/${pondId}/devices/power/startedAt`);
    const unsub = onValue(startRef, (snap) => {
      setAeratorStartTime(snap.val() || null);
    });
    return () => unsub();
  }, [pondId]);

  // Motor elapsed timer
  const [motorElapsed, setMotorElapsed] = useState(0);
  const [motorStartTime, setMotorStartTime] = useState<number | null>(null);

  useEffect(() => {
    if (!pondId) return;
    const startRef = ref(db, `ponds/${pondId}/devices/motor/startedAt`);
    const unsub = onValue(startRef, (snap) => {
      setMotorStartTime(snap.val() || null);
    });
    return () => unsub();
  }, [pondId]);

  useEffect(() => {
    if (!motorStartTime || !motor) {
      setMotorElapsed(0);
      return;
    }
    setMotorElapsed(Math.floor((Date.now() - motorStartTime) / 1000));
    const interval = setInterval(() => {
      setMotorElapsed(Math.floor((Date.now() - motorStartTime) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [motorStartTime, motor]);

  // Helper: Check if a schedule is currently active for a device (re-implemented simply using context data)
  const isScheduleActiveForDevice = useCallback((deviceType: string) => {
    const d = new Date();
    const currentMinutes = d.getHours() * 60 + d.getMinutes();
    const currentDay = d.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();

    return schedules.some(schedule => {
      if (!schedule.enabled || schedule.device !== deviceType) return false;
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
  }, [schedules]);

  // Visual countdowns for timers (still client-side)
  useEffect(() => {
    if (!aeratorStartTime || !power || isOffline) {
      setAeratorElapsed(0);
      return;
    }
    setAeratorElapsed(Math.floor((Date.now() - aeratorStartTime) / 1000));
    const interval = setInterval(() => {
      setAeratorElapsed(Math.floor((Date.now() - aeratorStartTime) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [aeratorStartTime, power, isOffline]);

  // Firebase listeners for page-specific UI data
  useEffect(() => {
    if (!pondId) return;
    const basePath = `/ponds/${pondId}`;
    const unsubs = [
      onValue(ref(db, `${basePath}/pondName`), (s) => setPondName(s.val() || "Pond")),
      onValue(ref(db, `${basePath}/location`), (s) => setLocation(s.val() || "")),
      onValue(ref(db, `${basePath}/heartbeat`), (s) => setHeartbeat(s.val() || 0)),
      onValue(ref(db, `${basePath}/linkedAt`), (s) => setLinkedAt(s.val() || 0)),
      onValue(ref(db, `${basePath}/eventLogs`), (s) => {
        const data = s.val();
        if (!data) { setEventLogs([]); setAllEventLogs([]); return; }
        const allList = Object.entries(data).map(([id, val]: any) => ({ id, ...val }));
        allList.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
        setAllEventLogs(allList);
        const cutoff = Date.now() - 48 * 60 * 60 * 1000;
        const filtered = allList.filter((e) => e.timestamp >= cutoff);
        setEventLogs(filtered.slice(0, 50));
      }),
      onValue(ref(db, `${basePath}/status/isAlertSilenced`), (s) => setIsAlertSilenced(s.val() === true)),
    ];
    return () => unsubs.forEach((u) => u());
  }, [pondId]);

  const [isAlertSilenced, setIsAlertSilenced] = useState(false);

  const toggleSilence = async () => {
    if (!pondId) return;
    await set(ref(db, `/ponds/${pondId}/status/isAlertSilenced`), !isAlertSilenced);
  };

  // Manual power control - switches to MANUAL mode (without toggling) or toggles if already in manual
  const handleManualPower = async () => {
    if (!pondId) return;
    
    const currentlyManual = powerMode === "manual";
    
    if (currentlyManual) {
      setPowerSending(true);
      await setDeviceState(pondId, "power", !power, "Manual");
      setTimeout(() => setPowerSending(false), 800);
    } else {
      const isScheduleActive = isScheduleActiveForDevice("aerator");
      if (isScheduleActive) {
        if (!window.confirm("A schedule is currently active. Switching to Manual mode will override the schedule. Continue?")) {
          return;
        }
      }
      await setDeviceMode(pondId, "power", "manual");
    }
  };

  const switchToAutoPower = () => {
    if (pondId) setDeviceMode(pondId, "power", "auto");
  };

  // Manual light control
  const handleManualLight = async () => {
    if (!pondId) return;

    const currentlyManual = lightMode === "manual";
    
    if (currentlyManual) {
      setLightSending(true);
      await setDeviceState(pondId, "light", !light, "Manual");
      setTimeout(() => setLightSending(false), 800);
    } else {
      const isScheduleActive = isScheduleActiveForDevice("light");
      if (isScheduleActive) {
        if (!window.confirm("A schedule is currently active. Switching to Manual mode will override the schedule. Continue?")) {
          return;
        }
      }
      await setDeviceMode(pondId, "light", "manual");
    }
  };

  const switchToAutoLight = () => {
    if (pondId) setDeviceMode(pondId, "light", "auto");
  };

  // Manual motor control
  const handleManualMotor = async () => {
    if (!pondId) return;

    const currentlyManual = motorMode === "manual";
    
    if (currentlyManual) {
      setMotorSending(true);
      await setDeviceState(pondId, "motor", !motor, "Manual");
      setTimeout(() => setMotorSending(false), 800);
    } else {
      const isScheduleActive = isScheduleActiveForDevice("motor");
      if (isScheduleActive) {
        if (!window.confirm("A schedule is currently active. Switching to Manual mode will override the schedule. Continue?")) {
          return;
        }
      }
      await setDeviceMode(pondId, "motor", "manual");
    }
  };

  const switchToAutoMotor = () => {
    if (pondId) setDeviceMode(pondId, "motor", "auto");
  };

  const deleteSchedule = (id: string) => remove(ref(db, `ponds/${pondId}/schedules/${id}`));

  const handleAddSchedule = () => {
    if (!startTime || !stopTime) return;
    const scheduleData: any = {
      device,
      startTime,
      stopTime,
      enabled: true,
      repeat
    };
    
    if (repeat === "custom" && customDays.length > 0) {
      scheduleData.customDays = customDays;
    }
    
    push(ref(db, `ponds/${pondId}/schedules`), scheduleData);
    setStartTime("");
    setStopTime("");
    setDevice("aerator");
    setRepeat("daily");
    setCustomDays([]);
    setShowAddSchedule(false);
  };

  const toggleSchedule = (id: string, enabled: boolean) => {
    set(ref(db, `ponds/${pondId}/schedules/${id}/enabled`), !enabled);
  };

  return (
    <div className="min-h-screen bg-background pb-8">
      <PondHeader
        pondName={pondName}
        location={location}
        isOnline={isOnline}
        isAlertSilenced={isAlertSilenced}
        onToggleSilence={toggleSilence}
        isCritical={isOffline && (power || light || motor)}
      />

      <div className="px-5 -mt-5 max-w-[480px] mx-auto space-y-4">
        {/* Aerator Control with Mode Indicator */}
        <div className="glass-card p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Aerator</span>
            <div className="flex items-center gap-2">
              <span className={`text-[10px] font-bold transition-colors ${powerMode === "auto" ? "text-primary" : "text-muted-foreground"}`}>AUTO</span>
              <button
                onClick={() => powerMode === "auto" ? handleManualPower() : switchToAutoPower()}
                className={`w-11 h-6 rounded-full transition-all duration-300 flex items-center px-1 cursor-pointer ${powerMode === "manual" ? "bg-warning" : "bg-primary"}`}
              >
                <div className={`w-4 h-4 rounded-full bg-white shadow-md transition-transform duration-300 ${powerMode === "manual" ? "translate-x-5" : ""}`} />
              </button>
              <span className={`text-[10px] font-bold transition-colors ${powerMode === "manual" ? "text-warning" : "text-muted-foreground"}`}>MANUAL</span>
            </div>
          </div>
          <AeratorControl
            power={power}
            powerSending={powerSending}
            aeratorElapsed={aeratorElapsed}
            onToggle={handleManualPower}
          />
          <div className="mt-2 text-[10px] text-muted-foreground text-center">
            Mode: <span className={powerMode === "auto" ? "text-primary font-bold" : "text-warning font-bold"}>{powerMode.toUpperCase()}</span>
          </div>
        </div>

        {/* Light Control with Mode Indicator */}
        <div className="glass-card p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Light</span>
            <div className="flex items-center gap-2">
              <span className={`text-[10px] font-bold transition-colors ${lightMode === "auto" ? "text-primary" : "text-muted-foreground"}`}>AUTO</span>
              <button
                onClick={() => lightMode === "auto" ? handleManualLight() : switchToAutoLight()}
                className={`w-11 h-6 rounded-full transition-all duration-300 flex items-center px-1 cursor-pointer ${lightMode === "manual" ? "bg-warning" : "bg-primary"}`}
              >
                <div className={`w-4 h-4 rounded-full bg-white shadow-md transition-transform duration-300 ${lightMode === "manual" ? "translate-x-5" : ""}`} />
              </button>
              <span className={`text-[10px] font-bold transition-colors ${lightMode === "manual" ? "text-warning" : "text-muted-foreground"}`}>MANUAL</span>
            </div>
          </div>
          <LightControl
            light={light}
            lightSending={lightSending}
            onToggle={handleManualLight}
          />
          <div className="mt-2 text-[10px] text-muted-foreground text-center">
            Mode: <span className={lightMode === "auto" ? "text-primary font-bold" : "text-warning font-bold"}>{lightMode.toUpperCase()}</span>
          </div>
        </div>

        {/* Motor Control with Mode Indicator */}
        <div className="glass-card p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Motor</span>
            <div className="flex items-center gap-2">
              <span className={`text-[10px] font-bold transition-colors ${motorMode === "auto" ? "text-primary" : "text-muted-foreground"}`}>AUTO</span>
              <button
                onClick={() => motorMode === "auto" ? handleManualMotor() : switchToAutoMotor()}
                className={`w-11 h-6 rounded-full transition-all duration-300 flex items-center px-1 cursor-pointer ${motorMode === "manual" ? "bg-warning" : "bg-primary"}`}
              >
                <div className={`w-4 h-4 rounded-full bg-white shadow-md transition-transform duration-300 ${motorMode === "manual" ? "translate-x-5" : ""}`} />
              </button>
              <span className={`text-[10px] font-bold transition-colors ${motorMode === "manual" ? "text-warning" : "text-muted-foreground"}`}>MANUAL</span>
            </div>
          </div>
          <MotorControl
            motor={motor}
            motorSending={motorSending}
            motorElapsed={motorElapsed}
            onToggle={handleManualMotor}
          />
          <div className="mt-2 text-[10px] text-muted-foreground text-center">
            Mode: <span className={motorMode === "auto" ? "text-primary font-bold" : "text-warning font-bold"}>{motorMode.toUpperCase()}</span>
          </div>
        </div>

        <DevicePanel
          pondId={pondId || ""}
          power={power}
          light={light}
          motor={motor}
          isOnline={isOnline}
          onToggleLight={handleManualLight}
        />

        <button 
          onClick={() => setShowSystemStatus(true)}
          className="w-full glass-card p-4 flex items-center justify-between active:scale-[0.98] transition-transform"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Activity size={20} className="text-primary" />
            </div>
            <div className="text-left">
              <p className="font-bold text-foreground text-sm">System Status</p>
              <p className="text-[10px] text-muted-foreground">Power, WiFi & Subscription Info</p>
            </div>
          </div>
          <ChevronRight size={20} className="text-muted-foreground" />
        </button>

        <YesterdayUsage eventLogs={allEventLogs} />
        <WeeklyAnalytics eventLogs={allEventLogs} />

        <ScheduleSection
          schedules={schedules}
          onAdd={() => setShowAddSchedule(true)}
          onToggle={toggleSchedule}
          onDelete={deleteSchedule}
        />

        <EventLogSection eventLogs={eventLogs} />
      </div>

      {showAddSchedule && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/30 backdrop-blur-md" onClick={() => setShowAddSchedule(false)}>
          <div className="w-full max-w-[480px] bg-card rounded-t-[2rem] p-6 space-y-5 animate-slide-up" onClick={(e) => e.stopPropagation()}>
            <div className="w-10 h-1 bg-muted rounded-full mx-auto" />
            <h3 className="text-lg font-extrabold text-foreground">Add Schedule</h3>
            
            <div>
              <label className="text-sm font-bold text-muted-foreground mb-1.5 block">Device</label>
              <select 
                value={device} 
                onChange={(e) => setDevice(e.target.value as "aerator" | "light" | "motor")}
                className="pond-input"
              >
                <option value="aerator">Aerator</option>
                <option value="light">Light</option>
                <option value="motor">Motor</option>
              </select>
            </div>

            <div>
              <label className="text-sm font-bold text-muted-foreground mb-1.5 block">Start Time</label>
              <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="pond-input" />
            </div>
            <div>
              <label className="text-sm font-bold text-muted-foreground mb-1.5 block">Stop Time</label>
              <input type="time" value={stopTime} onChange={(e) => setStopTime(e.target.value)} className="pond-input" />
            </div>

            <div>
              <label className="text-sm font-bold text-muted-foreground mb-1.5 block">Repeat</label>
              <select 
                value={repeat} 
                onChange={(e) => setRepeat(e.target.value as "once" | "daily" | "custom")}
                className="pond-input"
              >
                <option value="once">Once</option>
                <option value="daily">Daily</option>
                <option value="custom">Custom</option>
              </select>
            </div>

            {repeat === "custom" && (
              <div>
                <label className="text-sm font-bold text-muted-foreground mb-1.5 block">Select Days</label>
                <div className="grid grid-cols-7 gap-2">
                  {["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"].map((day) => (
                    <button
                      key={day}
                      type="button"
                      onClick={() => {
                        if (customDays.includes(day as any)) {
                          setCustomDays(customDays.filter(d => d !== day));
                        } else {
                          setCustomDays([...customDays, day as any]);
                        }
                      }}
                      className={`p-2 text-xs font-bold rounded-lg border transition-colors ${
                        customDays.includes(day as any)
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-background text-foreground border-border"
                      }`}
                    >
                      {day.charAt(0).toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <button onClick={() => setShowAddSchedule(false)} className="flex-1 pond-btn bg-secondary text-foreground">Cancel</button>
              <button onClick={handleAddSchedule} className="flex-1 pond-btn-primary">Save Schedule</button>
            </div>
          </div>
        </div>
      )}

      {showSystemStatus && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/30 backdrop-blur-md" onClick={() => setShowSystemStatus(false)}>
          <div className="w-full max-w-[480px] bg-card rounded-t-[2rem] p-6 space-y-4 animate-slide-up h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-extrabold text-foreground flex items-center gap-2">
                <Activity size={24} className="text-primary" /> System Status
              </h3>
              <button onClick={() => setShowSystemStatus(false)} className="w-8 h-8 rounded-full bg-muted flex items-center justify-center content-center hover:scale-105 active:scale-95 transition-transform">
                <X size={18} className="text-muted-foreground" />
              </button>
            </div>
            
            <PowerStatusCard pondId={pondId || ""} />
            <WifiStatusCard pondId={pondId || ""} />
            <RechargeStatusCard pondId={pondId || ""} />
            
            <div className="pt-4 pb-2">
              <button onClick={() => setShowSystemStatus(false)} className="w-full pond-btn bg-secondary text-foreground">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PondControl;