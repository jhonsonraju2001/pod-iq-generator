import { Droplets, Clock } from "lucide-react";

interface MotorControlProps {
  motor: boolean;
  motorSending: boolean;
  motorElapsed: number;
  onToggle: () => void;
}

const formatElapsed = (totalSecs: number) => {
  const h = String(Math.floor(totalSecs / 3600)).padStart(2, "0");
  const m = String(Math.floor((totalSecs % 3600) / 60)).padStart(2, "0");
  const s = String(totalSecs % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
};

const MotorControl = ({ motor, motorSending, motorElapsed, onToggle }: MotorControlProps) => {
  return (
    <div className={`glass-card-elevated p-6 space-y-5 transition-all duration-500 animate-fade-in-up ${
      motorSending ? "scale-[0.98]" : ""
    }`}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xl font-extrabold text-foreground">Motor Control</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {motorSending ? "Sending command..." : motor ? "Currently running" : "Currently stopped"}
          </p>
          {motor && (
            <div className="flex items-center gap-2 mt-2 px-3 py-1.5 rounded-xl bg-primary/10 w-fit">
              <Clock size={14} className="text-primary" />
              <span className="text-sm font-mono font-bold text-primary">{formatElapsed(motorElapsed)}</span>
            </div>
          )}
        </div>
        <div className={`relative w-20 h-20 rounded-[1.5rem] flex items-center justify-center transition-all duration-500 ${
          motor ? "bg-primary/15" : "bg-muted/50"
        }`}>
          {motor && (
            <div className="absolute inset-0 rounded-[1.5rem] bg-primary/10 animate-pulse" style={{ animationDuration: "2s" }} />
          )}
          <Droplets size={36} className={`transition-all duration-500 ${motor ? "text-primary drop-shadow-lg" : "text-muted-foreground"}`} />
        </div>
      </div>

      <button
        onClick={onToggle}
        disabled={motorSending}
        className={`w-full h-14 rounded-2xl font-bold text-base text-primary-foreground transition-all duration-300 active:scale-[0.97] flex items-center justify-center gap-2.5 ${
          motor
            ? "bg-gradient-to-r from-success to-emerald-400"
            : "bg-gradient-to-r from-destructive to-red-400"
        } ${motorSending ? "opacity-70" : ""}`}
        style={{ boxShadow: motor ? "var(--glow-success)" : "var(--glow-destructive)" }}
      >
        {motorSending ? (
          <div className="w-5 h-5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
        ) : (
          <>
            <span className={`w-3 h-3 rounded-full ${motor ? "bg-primary-foreground animate-pulse-glow" : "bg-primary-foreground/60"}`} />
            {motor ? "TURN OFF" : "TURN ON"}
          </>
        )}
      </button>
    </div>
  );
};

export default MotorControl;