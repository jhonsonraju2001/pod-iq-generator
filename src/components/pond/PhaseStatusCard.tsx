import { useEffect, useState } from "react";
import { Activity, AlertTriangle } from "lucide-react";
import { ref, onValue } from "firebase/database";
import { db } from "@/lib/firebase";
import { usePondMonitor } from "@/contexts/PondMonitorContext";

interface PhaseData {
  voltageRMS: number;
  phasePresent: boolean;
}

interface SensorData {
  R?: PhaseData;
  Y?: PhaseData;
  B?: PhaseData;
  allPhasesOK?: boolean;
  updatedAt?: number;
}

interface PhaseStatusCardProps {
  pondId: string;
}

const PhaseStatusCard = ({ pondId }: PhaseStatusCardProps) => {
  const { pondStates } = usePondMonitor();
  const pondState = pondStates[pondId];
  const isOnline = pondState?.status === "online";

  const [sensorData, setSensorData] = useState<SensorData | null>(null);

  useEffect(() => {
    if (!pondId) return;
    const sensorRef = ref(db, `ponds/${pondId}/gateway/sensor`);
    const unsub = onValue(sensorRef, (snap) => {
      setSensorData(snap.val());
    });
    return () => unsub();
  }, [pondId]);

  const allOK = isOnline && (sensorData?.allPhasesOK ?? false);
  const hasData = sensorData !== null;
  
  const renderPhase = (label: string, data?: PhaseData, colorClass?: string, bgClass?: string) => {
    const isPresent = isOnline && (data?.phasePresent ?? false);
    const voltage = data?.voltageRMS?.toFixed(1) || "0.0";
    
    if (!isOnline || !hasData) {
      return (
        <div className="flex flex-col items-center justify-center p-2 rounded-xl border bg-muted/10 border-border">
          <span className={`text-[10px] font-bold ${colorClass}`}>{label} PHASE</span>
          <span className="text-sm font-extrabold text-muted-foreground mt-1">-- V</span>
          <span className="text-[9px] mt-0.5 text-muted-foreground/50">OFFLINE</span>
        </div>
      );
    }
    
    return (
      <div className={`flex flex-col items-center justify-center p-2 rounded-xl border ${bgClass} ${isPresent ? '' : 'animate-pulse'}`}>
        <span className={`text-[10px] font-bold ${colorClass}`}>{label} PHASE</span>
        <span className={`text-sm font-extrabold mt-1 ${isPresent ? 'text-foreground' : 'text-destructive'}`}>{voltage}V</span>
        <span className={`text-[9px] mt-0.5 ${isPresent ? 'text-muted-foreground' : 'text-destructive font-bold'}`}>
          {isPresent ? "OK" : "FAULT"}
        </span>
      </div>
    );
  };

  return (
    <div className="glass-card p-4 animate-fade-in-up">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
            isOnline ? (allOK ? "bg-success/15" : "bg-destructive/10") : "bg-muted"
          }`}>
            <Activity size={20} className={isOnline ? (allOK ? "text-success" : "text-destructive") : "text-muted-foreground"} />
          </div>
          <div>
            <p className="font-bold text-foreground text-sm">3-Phase Power</p>
            <p className="text-[10px] text-muted-foreground">
              {!isOnline ? "Gateway Offline" : (allOK ? "All Phases Healthy" : "Phase Fault Detected")}
            </p>
          </div>
        </div>
        <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold ${
          !isOnline ? "bg-muted text-muted-foreground" : (allOK ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive")
        }`}>
          <span className={!isOnline ? "status-dot-offline" : (allOK ? "status-dot-online" : "status-dot-offline")} style={{ width: 6, height: 6 }} />
          {!isOnline ? "OFFLINE" : (allOK ? "NORMAL" : "FAULT")}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 mt-2">
        {renderPhase("R", sensorData?.R, "text-red-500", "bg-red-500/10 border-red-500/20")}
        {renderPhase("Y", sensorData?.Y, "text-yellow-500", "bg-yellow-500/10 border-yellow-500/20")}
        {renderPhase("B", sensorData?.B, "text-blue-500", "bg-blue-500/10 border-blue-500/20")}
      </div>

      {isOnline && !allOK && hasData && (
         <div className="mt-3 p-2 rounded-lg bg-destructive/10 border border-destructive/20 flex items-center gap-2">
           <AlertTriangle size={14} className="text-destructive shrink-0" />
           <p className="text-[10px] text-destructive font-bold">
             Phase sequence or voltage issue detected. Motor operation is unsafe.
           </p>
         </div>
      )}
    </div>
  );
};

export default PhaseStatusCard;
