import React, { useState, useEffect, useRef, useCallback } from "react";
import { ref, onValue } from "firebase/database";
import { db } from "@/lib/firebase";
import { triggerNotification } from "@/lib/fcm";
import { isDeviceOnline, OFFLINE_TIMEOUT_MS } from "@/lib/pondConnectivity";
import "./IotControlRoom.css";

type Status = "online" | "offline";

interface DeviceData {
  lastSeen: number;
  power: string;
  wifi: string;
}

interface ProcessedDevice {
  id: string;
  lastSeenOrig: number;
  lastSeenText: string;
  isAlive: boolean;
  powerStatus: Status;
  wifiStatus: Status;
}

interface Toast {
  id: string;
  message: string;
  type: "error" | "success";
}

// ---------------------------------------------------------
// WEB AUDIO API MANAGER
// ---------------------------------------------------------
class AudioManager {
  private ctx: AudioContext | null = null;
  private powerOsc: OscillatorNode | null = null;
  private powerGain: GainNode | null = null;
  private wifiOsc: OscillatorNode | null = null;
  private wifiGain: GainNode | null = null;
  
  private isPowerPlaying = false;
  private isWifiPlaying = false;

  private activePowerAlarms = new Set<string>();
  private activeWifiAlarms = new Set<string>();

  initContext() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  playPowerAlarm(pondId: string) {
    this.activePowerAlarms.add(pondId);
    this.initContext();
    if (this.isPowerPlaying || !this.ctx) return;
    this.isPowerPlaying = true;
    
    this.powerOsc = this.ctx.createOscillator();
    this.powerGain = this.ctx.createGain();
    
    this.powerOsc.type = "sawtooth";
    this.powerOsc.frequency.setValueAtTime(880, this.ctx.currentTime);
    
    // Looping LFO effect for alarm
    const lfo = this.ctx.createOscillator();
    lfo.type = "square";
    lfo.frequency.value = 2; // 2Hz pulse
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.4;
    lfo.connect(lfoGain);
    lfoGain.connect(this.powerGain.gain);
    lfo.start();

    this.powerOsc.connect(this.powerGain);
    this.powerGain.connect(this.ctx.destination);
    
    this.powerGain.gain.setValueAtTime(0, this.ctx.currentTime);
    this.powerGain.gain.linearRampToValueAtTime(0.4, this.ctx.currentTime + 0.1);
    this.powerOsc.start();
  }

  stopPowerAlarm(pondId: string) {
    this.activePowerAlarms.delete(pondId);
    if (this.activePowerAlarms.size === 0 && this.isPowerPlaying) {
      this.isPowerPlaying = false;
      if (this.powerGain && this.ctx) {
        this.powerGain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.2);
        setTimeout(() => {
          this.powerOsc?.stop();
          this.powerOsc?.disconnect();
          this.powerOsc = null;
          this.powerGain = null;
        }, 300);
      }
    }
  }

  // WiFi alarm intentionally disabled per requirements
  playWifiAlarm(pondId: string) {
    // No-op
  }

  stopWifiAlarm(pondId: string) {
    // No-op
  }

  stopAllForPond(pondId: string) {
    this.stopPowerAlarm(pondId);
  }

  playRestoredChime() {
    this.initContext();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "sine";
    osc.connect(gain);
    gain.connect(this.ctx.destination);

    gain.gain.setValueAtTime(0, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.5, this.ctx.currentTime + 0.1);
    gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.6);

    osc.frequency.setValueAtTime(440, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, this.ctx.currentTime + 0.6);

    osc.start(this.ctx.currentTime);
    osc.stop(this.ctx.currentTime + 0.6);
  }
}

const audioManager = new AudioManager();

// ---------------------------------------------------------
// REACT COMPONENT
// ---------------------------------------------------------
const IoTControlRoom: React.FC = () => {
  const [devices, setDevices] = useState<Record<string, ProcessedDevice>>({});
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [activeAlarms, setActiveAlarms] = useState<Set<string>>(new Set());
  
  // Track previous states to detect transitions
  const prevStatesRef = useRef<Record<string, { power: Status, wifi: Status }>>({});

  const addToast = useCallback((message: string, type: "error" | "success") => {
    const id = Date.now().toString() + Math.random();
    setToasts(prev => [...prev, { id, message, type }]);
    
    // Auto remove after 6 seconds unless closed manually
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 6000);
  }, []);

  const triggerBrowserNotification = (title: string, body: string) => {
    triggerNotification(title, body);
  };

  // Main Polling & Subscription Loop
  useEffect(() => {
    let rawData: Record<string, DeviceData> = {};
    
    const pondsRef = ref(db, 'ponds');
    const unsubscribe = onValue(pondsRef, (snapshot) => {
      if (snapshot.exists()) {
        rawData = snapshot.val();
        evaluateStatuses(rawData);
      }
    });

    const intervalId = setInterval(() => {
      evaluateStatuses(rawData);
    }, 5000);

    const evaluateStatuses = (data: Record<string, any>) => {
      const now = Date.now();
      const updatedDevices: Record<string, ProcessedDevice> = {};

      Object.entries(data).forEach(([pondId, pondData]) => {
        const lastSeen = pondData.status?.lastSeen || 0;
        const online = isDeviceOnline(lastSeen, now);
        
        // Use strict 60s rule
        const powerStatus = online ? "online" : "offline";
        const wifiStatus = online ? "online" : "offline";

        let lastSeenText = "Never";
        if (lastSeen > 0) {
          const secs = Math.floor((now - lastSeen) / 1000);
          lastSeenText = secs > 60 ? `${Math.floor(secs/60)}m ago` : `${secs}s ago`;
        }

        updatedDevices[pondId] = {
          id: pondId,
          lastSeenOrig: lastSeen,
          lastSeenText,
          isAlive: online,
          powerStatus,
          wifiStatus
        };
      });

      setDevices(updatedDevices);
    };


    return () => {
      unsubscribe();
      clearInterval(intervalId);
    };
  }, [addToast]);

  const handleStopAlarm = (pondId: string) => {
    audioManager.stopAllForPond(pondId);
    setActiveAlarms(prev => {
      const next = new Set(prev);
      next.delete(pondId);
      return next;
    });
  };

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  // To initialize Web Audio API on first user interaction
  const unlockAudio = () => {
    audioManager.initContext();
  };

  const totalDevices = Object.keys(devices).length;
  const onlineDevices = Object.values(devices).filter(d => d.isAlive).length;

  return (
    <div className="iot-dashboard" onClick={unlockAudio}>
      
      {/* HEADER */}
      <header className="iot-header">
        <h1>NEXUS COMMAND CENTER <span>// POND TELEMETRY</span></h1>
        <div className="iot-stats">
          <span className={onlineDevices === totalDevices ? "stat-all-ok" : "stat-warning"}>
            SYSTEMS ONLINE: {onlineDevices} / {totalDevices}
          </span>
        </div>
      </header>

      {/* TOAST STACK */}
      <div className="iot-toast-container">
        {toasts.map(toast => (
          <div key={toast.id} className={`iot-toast iot-toast-${toast.type}`}>
            <span>{toast.message}</span>
            <button className="iot-toast-close" onClick={() => removeToast(toast.id)}>✕</button>
          </div>
        ))}
      </div>

      {/* DEVICE GRID */}
      <div className="iot-grid">
        {Object.values(devices).map(device => (
          <div key={device.id} className={`iot-card ${!device.isAlive ? 'card-offline' : ''}`}>
            
            <div className="card-header">
              <span className="card-id">POND ID: {device.id}</span>
              <span className={`card-live-badge ${device.isAlive ? 'badge-pulse' : 'badge-strobe'}`}>
                [{device.isAlive ? 'LIVE' : 'LOST'}]
              </span>
            </div>
            
            <div className="card-meta">
              Last Seen: <span className="mono-text">{device.lastSeenText}</span>
            </div>

            <div className="card-status-rows">
              {/* POWER ROW */}
              <div className="status-row">
                <div className="status-label">⚡ POWER</div>
                <div className={`status-indicator ${device.powerStatus === 'online' ? 'indicator-online' : 'indicator-offline'}`}>
                  <div className="indicator-blocks">████</div>
                  <div className="indicator-text">{device.powerStatus.toUpperCase()}</div>
                </div>
              </div>

              {/* WIFI ROW */}
              <div className="status-row">
                <div className="status-label">
                  {/* Instantly reactive Wifi Icon */}
                  {device.wifiStatus === 'online' ? (
                     <svg className="reactive-icon icon-green" viewBox="0 0 24 24" fill="currentColor">
                       <path d="M12 21L15.6 16.2C14.6 15.4 13.4 15 12 15C10.6 15 9.4 15.4 8.4 16.2L12 21ZM12 3C7.9 3 4.1 4.4 1.1 6.8L3.5 9.9C5.9 8 8.8 6.9 12 6.9C15.2 6.9 18.1 8 20.5 9.9L22.9 6.8C19.9 4.4 16.1 3 12 3ZM12 9C9.3 9 6.8 10 4.9 11.6L7.2 14.7C8.6 13.6 10.2 13 12 13C13.8 13 15.4 13.6 16.8 14.7L19.1 11.6C17.2 10 14.7 9 12 9Z" />
                     </svg>
                  ) : (
                     <svg className="reactive-icon icon-red" viewBox="0 0 24 24" fill="currentColor">
                       <path d="M24 6.81C21.05 4.44 16.7 3 12 3C8.42 3 5.09 4.05 2.21 5.86L1 4.65L22.65 26.3L24 25.09L21.37 22.46L24 16.21L24 6.81ZM16.3 17.39L18.66 14.56C16.86 13.1 14.55 12.22 12 12.22C11.83 12.22 11.67 12.23 11.51 12.24L16.3 17.39ZM8.22 13.83L6.08 11.69C7.79 10.37 9.8 9.51 12 9.51C14.28 9.51 16.38 10.33 18.11 11.68L20.47 9.07C18.15 7.15 15.24 6 12 6C9.17 6 6.55 6.95 4.38 8.44L20.55 24.62L22.02 26.09C22.02 26.09 23.36 24.52 23.86 24.03C23.95 23.92 23.97 23.75 23.89 23.63L8.22 13.83ZM16.34 20.37L12 21L7.66 20.37C6.07 19.34 4.81 17.81 4.18 15.98L2.09 18.06C2.9 20.43 4.54 22.37 6.64 23.65L12 20.42L16.48 23.66C17.36 23.01 18.13 22.21 18.73 21.31L16.34 20.37ZM8.79 16.09L5.34 12.65C4.24 13.48 3.32 14.49 2.65 15.65L6.65 20.45L8.79 16.09Z" />
                     </svg>
                  )}
                  📶 WIFI
                </div>
                <div className={`status-indicator ${device.wifiStatus === 'online' ? 'indicator-online' : 'indicator-offline'}`}>
                  <div className="indicator-blocks">████</div>
                  <div className="indicator-text">{device.wifiStatus.toUpperCase()}</div>
                </div>
              </div>
            </div>
            
            <div className="card-actions">
              {activeAlarms.has(device.id) && (
                <button className="btn-stop-alarm" onClick={(e) => { e.stopPropagation(); handleStopAlarm(device.id); }}>
                  🔕 STOP ALARM
                </button>
              )}
            </div>

          </div>
        ))}
        {totalDevices === 0 && (
          <div className="iot-empty-state">
            Establishing sat-link to devices... (0 detected)
          </div>
        )}
      </div>

    </div>
  );
};

export default IoTControlRoom;
