import { MapPin, Globe, Zap, Wifi, WifiOff, AlertTriangle, User } from "lucide-react";
import ValidityBar from "./ValidityBar";

interface AdminPondCardProps {
  pondId: string;
  pondData: {
    pondName?: string;
    location?: string;
    ownerUID?: string;
    deviceIP?: string;
    wifiStatus?: boolean;
    online?: boolean;
    devices?: {
      power?: {
        state?: boolean;
        status?: string;
      };
      light?: boolean;
    };
    validity?: {
      startDate?: number;
      validDays?: number;
      expiryDate?: number;
    };
    eventLogs?: Record<string, {
      message?: string;
      timestamp?: number;
    }>;
  };
}

const AdminPondCard: React.FC<AdminPondCardProps> = ({ pondId, pondData }) => {
  const isOnline = pondData.online ?? false;
  const wifiStatus = pondData.wifiStatus ?? false;
  const powerStatus = pondData.devices?.power?.state ?? false;
  
  // Get the last heartbeat or linkedAt timestamp
  const lastSeen = pondData.eventLogs 
    ? Math.max(...Object.values(pondData.eventLogs).map(log => log.timestamp || 0))
    : undefined;

  const lastSeenText = (() => {
    if (!lastSeen) return "Never";
    const date = new Date(lastSeen);
    const diffMs = Date.now() - lastSeen;
    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMinutes / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffDays > 365) return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    if (diffDays > 7) return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    if (diffDays > 1) return `${diffDays} days ago`;
    if (diffHours > 1) return `${diffHours} hours ago`;
    if (diffMinutes > 1) return `${diffMinutes} mins ago`;
    return "Just now";
  })();

  return (
    <div className="glass-card-elevated p-0 overflow-hidden transition-all duration-300 hover:scale-[1.01] active:scale-[0.99]">
      {/* Status strip at top */}
      <div className={`h-1 w-full ${
        isOnline 
          ? "bg-gradient-to-r from-success to-emerald-400" 
          : "bg-gradient-to-r from-destructive to-red-400"
      }`} />

      <div className="p-4 space-y-3">
        {/* Header with pond name and status */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-extrabold text-foreground text-base truncate">
                {pondData.pondName || "Unnamed Pond"}
              </h3>
              <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                isOnline 
                  ? "bg-success/10 text-success" 
                  : "bg-destructive/10 text-destructive"
              }`}>
                <span className={`w-2 h-2 rounded-full ${
                  isOnline ? "bg-success animate-pulse" : "bg-destructive"
                }`} />
                {isOnline ? "Online" : "Offline"}
              </span>
            </div>
            
            {/* Location */}
            {pondData.location && (
              <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-1.5">
                <MapPin size={10} className="text-primary/60" /> 
                {pondData.location}
              </p>
            )}

            {/* Device IP */}
            {pondData.deviceIP && (
              <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                <Globe size={10} className="text-primary/60" /> 
                {pondData.deviceIP}
              </p>
            )}

            {/* Pond ID */}
            <p className="text-[10px] text-muted-foreground font-mono mt-1 truncate">
              ID: {pondId}
            </p>
          </div>

          {/* Owner info */}
          <div className="flex flex-col items-end gap-1.5 shrink-0">
            <span className="px-2 py-0.5 rounded-lg bg-primary/10 text-primary text-[9px] font-bold flex items-center gap-1">
              <User size={9} /> Owner
            </span>
            <span className="text-[9px] text-muted-foreground truncate max-w-[100px]">
              {pondData.ownerUID?.slice(0, 12)}...
            </span>
          </div>
        </div>

        {/* Device Status Badges */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* WiFi Status */}
          <div className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold ${
            wifiStatus 
              ? "bg-success/10 text-success" 
              : "bg-destructive/10 text-destructive"
          }`}>
            {wifiStatus ? <Wifi size={14} /> : <WifiOff size={14} />}
            <span>WiFi</span>
          </div>

          {/* Power Status */}
          <div className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold ${
            powerStatus 
              ? "bg-success/10 text-success" 
              : "bg-muted/60 text-muted-foreground"
          }`}>
            <Zap size={14} className={powerStatus ? "animate-pulse" : ""} />
            <span>Aerator</span>
          </div>

          {/* Last Seen */}
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-muted/60 text-muted-foreground text-xs font-bold">
            <span>{lastSeenText}</span>
          </div>
        </div>

        {/* Validity Bar */}
        <ValidityBar 
          startDate={pondData.validity?.startDate}
          validDays={pondData.validity?.validDays}
          expiryDate={pondData.validity?.expiryDate}
        />
      </div>
    </div>
  );
};

export default AdminPondCard;