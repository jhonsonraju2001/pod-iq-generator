import { Activity, Zap, Wifi, WifiOff, Clock } from "lucide-react";

interface EventLog {
  id: string;
  type: string;
  message: string;
  timestamp: number;
}

interface EventLogSectionProps {
  eventLogs: EventLog[];
}

const eventIcon = (type: string) => {
  switch (type) {
    case "power": return <Zap size={14} className="text-success" />;
    case "offline": return <WifiOff size={14} className="text-destructive" />;
    case "online": return <Wifi size={14} className="text-success" />;
    case "schedule": return <Clock size={14} className="text-primary" />;
    default: return <Activity size={14} className="text-muted-foreground" />;
  }
};

const EventLogSection = ({ eventLogs }: EventLogSectionProps) => {
  return (
    <div className="glass-card space-y-3 animate-fade-in-up" style={{ animationDelay: "0.35s" }}>
      <h3 className="font-extrabold text-foreground flex items-center gap-2">
        <Activity size={18} className="text-primary" /> Event Log
      </h3>
      {eventLogs.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-6 opacity-60">No events yet</p>
      ) : (
        <div className="space-y-1 max-h-[300px] overflow-y-auto">
          {eventLogs.map((log) => (
            <div key={log.id} className="flex items-start gap-3 py-2.5 border-b border-border/30 last:border-0">
              <div className="w-8 h-8 rounded-xl bg-muted/60 flex items-center justify-center mt-0.5">
                {eventIcon(log.type)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground">{log.message}</p>
                <p className="text-[10px] text-muted-foreground">
                  {(() => {
                    const d = new Date(log.timestamp);
                    const diffDays = Math.floor((Date.now() - log.timestamp) / (1000 * 60 * 60 * 24));
                    if (diffDays < 1) return `Today, ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
                    if (diffDays < 2) return `Yesterday, ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
                    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
                  })()}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default EventLogSection;
