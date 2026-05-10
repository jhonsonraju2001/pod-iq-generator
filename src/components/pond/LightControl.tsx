import { Lightbulb, Clock } from "lucide-react";

interface LightControlProps {
  light: boolean;
  lightSending: boolean;
  onToggle: () => void;
}

const LightControl = ({ light, lightSending, onToggle }: LightControlProps) => {
  return (
    <div className={`glass-card-elevated p-6 space-y-5 transition-all duration-500 animate-fade-in-up ${
      lightSending ? "scale-[0.98]" : ""
    }`}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xl font-extrabold text-foreground">Light Control</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {lightSending ? "Sending command..." : light ? "Currently on" : "Currently off"}
          </p>
        </div>
        <div className={`relative w-20 h-20 rounded-[1.5rem] flex items-center justify-center transition-all duration-500 ${
          light ? "bg-warning/15" : "bg-muted/50"
        }`}>
          {light && (
            <div className="absolute inset-0 rounded-[1.5rem] bg-warning/10 animate-pulse" style={{ animationDuration: "2s" }} />
          )}
          <Lightbulb size={36} className={`transition-all duration-500 ${light ? "text-warning drop-shadow-lg" : "text-muted-foreground"}`} />
        </div>
      </div>

      <button
        onClick={onToggle}
        disabled={lightSending}
        className={`w-full h-14 rounded-2xl font-bold text-base text-primary-foreground transition-all duration-300 active:scale-[0.97] flex items-center justify-center gap-2.5 ${
          light
            ? "bg-gradient-to-r from-success to-emerald-400"
            : "bg-gradient-to-r from-destructive to-red-400"
        } ${lightSending ? "opacity-70" : ""}`}
        style={{ boxShadow: light ? "var(--glow-success)" : "var(--glow-destructive)" }}
      >
        {lightSending ? (
          <div className="w-5 h-5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
        ) : (
          <>
            <span className={`w-3 h-3 rounded-full ${light ? "bg-primary-foreground animate-pulse-glow" : "bg-primary-foreground/60"}`} />
            {light ? "TURN OFF" : "TURN ON"}
          </>
        )}
      </button>
    </div>
  );
};

export default LightControl;