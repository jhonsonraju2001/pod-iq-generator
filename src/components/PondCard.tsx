import { useNavigate } from "react-router-dom";
import { Pond } from "@/types/pond";
import { ChevronRight, MapPin, Globe, Zap, AlertTriangle, UserCheck } from "lucide-react";
import { usePondMonitor } from "@/contexts/PondMonitorContext";
import { ref, set } from "firebase/database";
import { db } from "@/lib/firebase";

interface PondCardProps {
  pond: Pond;
  currentUID: string;
}

const PondCard = ({ pond, currentUID }: PondCardProps) => {
  const navigate = useNavigate();
  const { pondStates, now } = usePondMonitor();
  const pondState = pondStates[pond.id];

  const isOnline = pondState?.status === "online";
  const powerOn = pondState?.powerState ?? false;
  const lightOn = pondState?.lightState ?? false;
  const motorOn = pondState?.motorState ?? false;
  const lastSeen = pondState?.lastSeen ?? null;
  const isAlertSilenced = pondState?.isAlertSilenced ?? false;

  const isCritical = !isOnline && (powerOn || lightOn || motorOn);

  const handleToggleSilence = async (e: React.MouseEvent) => {
    e.stopPropagation();
    await set(ref(db, `/ponds/${pond.id}/status/isAlertSilenced`), !isAlertSilenced);
  };

  const lastLoginText = (() => {
    if (!lastSeen) return "N/A";
    const date = new Date(lastSeen);
    const diffDays = Math.floor((Date.now() - lastSeen) / (1000 * 60 * 60 * 24));
    if (diffDays > 365) return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    if (diffDays > 7) return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    if (diffDays > 1) return date.toLocaleDateString('en-US', { weekday: 'short', hour: 'numeric', minute: 'numeric' });
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: 'numeric' });
  })();

  return (
    <div className="glass-card-elevated p-0 overflow-hidden transition-all duration-300 hover:scale-[1.01] active:scale-[0.99]">
      <div className={`h-1 w-full ${isOnline ? "bg-gradient-to-r from-success to-emerald-400" : "bg-gradient-to-r from-destructive to-red-400"}`} />

      <div className="p-4 space-y-3">
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2.5">
              <h3 className="font-extrabold text-foreground text-base truncate">{pond.pondName}</h3>
              <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${isOnline ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"
                }`}>
                <span className={isOnline ? "status-dot-online" : "status-dot-offline"} style={{ width: 6, height: 6 }} />
                {isOnline ? "Online" : "Offline"}
              </span>
            </div>
            {pond.location && (
              <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-1.5">
                <MapPin size={10} className="text-primary/60" /> {pond.location}
              </p>
            )}
            <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
              <Globe size={10} className="text-primary/60" /> {pond.deviceIP}
            </p>
          </div>

          <div className="flex flex-col items-end gap-1.5">
            <span className="px-2 py-0.5 rounded-lg bg-primary/10 text-primary text-[9px] font-bold flex items-center gap-1">
              <UserCheck size={9} /> Owner
            </span>
            <span className="text-[9px] text-muted-foreground">Login: {lastLoginText}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className={`flex-1 flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all duration-500 ${isOnline && powerOn ? "bg-success/10 text-success" : "bg-muted/60 text-muted-foreground"
            }`}>
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all duration-500 ${isOnline && powerOn ? "bg-success/15" : "bg-muted"
              }`}>
              <Zap size={16} className={isOnline && powerOn ? "text-success" : ""} />
            </div>
            <div>
              <span className="block">Aerator</span>
              <span className="text-[10px] font-medium opacity-70">{isOnline && powerOn ? "Running" : "Stopped"}</span>
            </div>
            {isOnline && powerOn && (
              <div className="ml-auto w-2 h-2 rounded-full bg-success animate-pulse-glow" />
            )}
          </div>
          {!isOnline && (
            <div className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-destructive/10 text-destructive text-xs font-bold">
              <AlertTriangle size={14} className="animate-pulse-glow" />
              <span>Alert</span>
            </div>
          )}
          {isCritical && (
            <button
              onClick={handleToggleSilence}
              className={`ml-auto px-3 py-2 rounded-xl text-[10px] font-black tracking-tighter transition-all ${isAlertSilenced
                  ? "bg-muted text-muted-foreground opacity-50"
                  : "bg-destructive text-destructive-foreground animate-pulse"
                }`}
            >
              {isAlertSilenced ? "SILENCED" : "STOP"}
            </button>
          )}
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => navigate(`/pond/${pond.id}`)}
            className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl bg-gradient-to-r from-primary to-primary-light text-primary-foreground text-sm font-bold active:scale-[0.97] transition-all duration-200"
            style={{ boxShadow: "var(--glow-primary)" }}
          >
            Control Panel <ChevronRight size={16} />
          </button>
          <button
            onClick={() => navigate(`/sender/${pond.id}`)}
            className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl bg-secondary text-secondary-foreground text-sm font-bold active:scale-[0.97] transition-all duration-200 border border-secondary"
          >
            Sender Panel <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default PondCard;
