import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

interface PondHeaderProps {
  pondName: string;
  location: string;
  isOnline: boolean;
  isAlertSilenced?: boolean;
  onToggleSilence?: () => void;
  isCritical?: boolean;
}

const PondHeader = ({ 
  pondName, 
  location, 
  isOnline, 
  isAlertSilenced, 
  onToggleSilence,
  isCritical 
}: PondHeaderProps) => {
  const navigate = useNavigate();

  return (
    <div className="glass-header px-5 pt-12 pb-10 rounded-b-[2.5rem]">
      <div className="relative z-10 flex items-center gap-3 max-w-[480px] mx-auto">
        <button onClick={() => navigate("/home")} className="w-10 h-10 rounded-2xl bg-primary-foreground/15 backdrop-blur-sm flex items-center justify-center active:scale-90 transition-transform">
          <ArrowLeft size={20} className="text-primary-foreground" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-extrabold text-primary-foreground truncate">{pondName}</h1>
          {location && <p className="text-xs text-primary-foreground/60">{location}</p>}
        </div>
        
        <div className="flex flex-col items-end gap-2">
          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold backdrop-blur-sm border border-primary-foreground/10 ${
            isOnline ? "bg-success/20 text-primary-foreground" : "bg-destructive/20 text-primary-foreground"
          }`}>
            <span className={isOnline ? "status-dot-online" : "status-dot-offline"} style={{ width: 8, height: 8 }} />
            {isOnline ? "Online" : "Offline"}
          </div>

          {isCritical && onToggleSilence && (
            <button 
              onClick={(e) => { e.stopPropagation(); onToggleSilence(); }}
              className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-tighter transition-all ${
                isAlertSilenced 
                ? "bg-muted text-muted-foreground opacity-50" 
                : "bg-destructive text-destructive-foreground animate-pulse shadow-[0_0_15px_rgba(239,68,68,0.5)]"
              }`}
            >
              {isAlertSilenced ? "ALARM STOPPED" : "🛑 STOP ALARM"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};


export default PondHeader;
