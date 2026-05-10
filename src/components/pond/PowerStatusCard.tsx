import { useEffect, useState, useRef } from "react";
import { Zap, AlertTriangle, CheckCircle } from "lucide-react";
import { ref, onValue } from "firebase/database";
import { db } from "@/lib/firebase";
import { usePondMonitor } from "@/contexts/PondMonitorContext";
import { isSirenPlaying, stopDangerSiren } from "@/lib/audioAlerts";

interface PowerStatusCardProps {
  pondId: string;
}

const PowerStatusCard = ({ pondId }: PowerStatusCardProps) => {
  const { pondStates, now } = usePondMonitor();
  const pondState = pondStates[pondId];

  const isPowered = pondState?.status === "online";
  const activeDevices = [
    pondState?.powerState && "Aerator",
    pondState?.lightState && "Light",
    pondState?.motorState && "Motor"
  ].filter(Boolean);

  const timeSinceLastSeen = pondState?.lastSeen ? Math.floor((now - pondState.lastSeen) / 1000) : null;

  return (
    <div className="glass-card p-4 animate-fade-in-up">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
            isPowered ? "bg-success/15" : "bg-destructive/10"
          }`}>
            <Zap size={20} className={isPowered ? "text-success" : "text-destructive"} />
          </div>
          <div>
            <p className="font-bold text-foreground text-sm">Power Status</p>
            <p className="text-[10px] text-muted-foreground">
              {isPowered ? "System Online" : "Power Failure"}
            </p>
          </div>
        </div>
        <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold ${
          isPowered ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"
        }`}>
          <span className={isPowered ? "status-dot-online" : "status-dot-offline"} style={{ width: 6, height: 6 }} />
          {isPowered ? "ON" : "OFF"}
        </div>
      </div>

      {!isPowered && (
        <div className={`mt-3 p-3 rounded-xl border flex items-center gap-2 ${activeDevices.length > 0 ? 'bg-destructive/10 border-destructive/20 animate-pulse' : 'bg-muted/30 border-border'}`}>
          <AlertTriangle size={16} className={activeDevices.length > 0 ? "text-destructive shrink-0" : "text-muted-foreground shrink-0"} />
          <div className="flex-1 min-w-0">
            <p className={`text-xs font-bold ${activeDevices.length > 0 ? 'text-destructive' : 'text-foreground'}`}>
              {activeDevices.length > 0 ? 'CRITICAL: Power Failure!' : 'System Power Failure'}
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5">
              {activeDevices.length > 0 
                ? `${activeDevices.join(", ")} ${activeDevices.length === 1 ? "was" : "were"} ON when power failed`
                : 'Pond monitoring is currently offline'}
            </p>
          </div>

        </div>
      )}

      {isPowered && pondState?.lastSeen && (
        <div className="mt-3 flex items-center gap-2 text-[10px] text-muted-foreground">
          <CheckCircle size={12} className="text-success" />
          <span>Last seen {timeSinceLastSeen !== null ? `${timeSinceLastSeen}s ago` : "recently"}</span>
        </div>
      )}
    </div>
  );
};

export default PowerStatusCard;
