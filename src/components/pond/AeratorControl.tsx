import { Zap, Clock } from "lucide-react";

interface AeratorControlProps {
  power: boolean;
  powerSending: boolean;
  aeratorElapsed: number;
  onToggle: () => void;
}

const formatElapsed = (totalSecs: number) => {
  const h = String(Math.floor(totalSecs / 3600)).padStart(2, "0");
  const m = String(Math.floor((totalSecs % 3600) / 60)).padStart(2, "0");
  const s = String(totalSecs % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
};

const AeratorControl = ({ power, powerSending, aeratorElapsed, onToggle }: AeratorControlProps) => {
  return (
    <div className={`glass-card-elevated p-6 space-y-5 transition-all duration-500 animate-fade-in-up ${
      powerSending ? "scale-[0.98]" : ""
    }`}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xl font-extrabold text-foreground">Aerator Power</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {powerSending ? "Sending command..." : power ? "Currently running" : "Currently stopped"}
          </p>
          {power && (
            <div className="flex items-center gap-2 mt-2 px-3 py-1.5 rounded-xl bg-success/10 w-fit">
              <Clock size={14} className="text-success" />
              <span className="text-sm font-mono font-bold text-success">{formatElapsed(aeratorElapsed)}</span>
            </div>
          )}
        </div>
        <div className={`relative w-20 h-20 rounded-[1.5rem] flex items-center justify-center transition-all duration-500 ${
          power ? "bg-success/15" : "bg-muted/50"
        }`}>
          {power && (
            <div className="absolute inset-0 rounded-[1.5rem] bg-success/10 animate-ping" style={{ animationDuration: "2.5s" }} />
          )}
          <Zap size={36} className={`transition-all duration-500 ${power ? "text-success drop-shadow-lg" : "text-muted-foreground"}`} />
        </div>
      </div>

      <button
        onClick={onToggle}
        disabled={powerSending}
        className={`w-full h-14 rounded-2xl font-bold text-base text-primary-foreground transition-all duration-300 active:scale-[0.97] flex items-center justify-center gap-2.5 ${
          power
            ? "bg-gradient-to-r from-success to-emerald-400"
            : "bg-gradient-to-r from-destructive to-red-400"
        } ${powerSending ? "opacity-70" : ""}`}
        style={{ boxShadow: power ? "var(--glow-success)" : "var(--glow-destructive)" }}
      >
        {powerSending ? (
          <div className="w-5 h-5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
        ) : (
          <>
            <span className={`w-3 h-3 rounded-full ${power ? "bg-primary-foreground animate-pulse-glow" : "bg-primary-foreground/60"}`} />
            {power ? "TURN OFF" : "TURN ON"}
          </>
        )}
      </button>
    </div>
  );
};

export default AeratorControl;
