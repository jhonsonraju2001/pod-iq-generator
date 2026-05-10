import { Wifi, WifiOff } from "lucide-react";
import { usePondMonitor } from "@/contexts/PondMonitorContext";

interface WifiStatusCardProps {
  pondId: string;
}

const WifiStatusCard = ({ pondId }: WifiStatusCardProps) => {
  const { pondStates } = usePondMonitor();
  const pondState = pondStates[pondId];

  const isOnline = pondState?.status === "online";
  const rssi = pondState?.rssi ?? null;

  const getSignalInfo = () => {
    if (!isOnline || rssi === null) {
      return {
        label: "Offline",
        color: "text-destructive",
        bgColor: "bg-destructive/10",
        borderColor: "border-destructive/20",
        strength: 0,
        signalBars: [false, false, false, false]
      };
    }

    let strength: number;
    let label: string;
    let color: string;
    let bgColor: string;
    let borderColor: string;

    if (rssi >= -50) {
      strength = 4; label = "Strong"; color = "text-success"; bgColor = "bg-success/15"; borderColor = "border-success/20";
    } else if (rssi >= -60) {
      strength = 3; label = "Good"; color = "text-success"; bgColor = "bg-success/10"; borderColor = "border-success/20";
    } else if (rssi >= -70) {
      strength = 2; label = "Medium"; color = "text-warning"; bgColor = "bg-warning/10"; borderColor = "border-warning/20";
    } else {
      strength = 1; label = "Weak"; color = "text-destructive"; bgColor = "bg-destructive/10"; borderColor = "border-destructive/20";
    }

    return { label, color, bgColor, borderColor, strength, signalBars: [strength >= 1, strength >= 2, strength >= 3, strength >= 4] };
  };

  const signalInfo = getSignalInfo();

  return (
    <div className="glass-card p-4 animate-fade-in-up">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
            isOnline ? signalInfo.bgColor : "bg-muted"
          }`}>
            {isOnline ? (
              <div className="relative">
                <Wifi size={20} className={signalInfo.color} />
                <div className={`absolute inset-0 rounded-full animate-ping opacity-20 ${
                  signalInfo.color.replace('text-', 'bg-')
                }`} style={{ animationDuration: '2s' }} />
              </div>
            ) : (
              <WifiOff size={20} className="text-muted-foreground" />
            )}
          </div>
          <div>
            <p className="font-bold text-foreground text-sm">WiFi Status</p>
            <p className="text-[10px] text-muted-foreground">
              {isOnline ? `Signal: ${signalInfo.label}` : "Disconnected"}
            </p>
          </div>
        </div>
        <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold ${
          isOnline ? `${signalInfo.bgColor} ${signalInfo.color}` : "bg-muted text-muted-foreground"
        }`}>
          <span className={isOnline ? "status-dot-online" : "status-dot-offline"} style={{ width: 6, height: 6 }} />
          {isOnline ? signalInfo.label : "Offline"}
        </div>
      </div>

      <div className="mb-3">
        <div className="flex items-end gap-1.5 h-6">
          {signalInfo.signalBars.map((active, index) => (
            <div
              key={index}
              className={`w-2 rounded-full transition-all duration-300 ${
                active 
                  ? `${signalInfo.color.replace('text-', 'bg-')} animate-pulse`
                  : "bg-muted/40"
              }`}
              style={{ 
                height: `${8 + index * 4}px`,
                animationDelay: `${index * 0.15}s`,
                animationDuration: '1.5s'
              }}
            />
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div className="text-[10px] text-muted-foreground">
          {rssi !== null ? (
            <span>RSSI: <span className={`font-bold ${signalInfo.color}`}>{rssi} dBm</span></span>
          ) : (
            <span>RSSI: <span className="font-bold text-muted-foreground">N/A</span></span>
          )}
        </div>
        <div className="text-[10px] text-muted-foreground">
          {isOnline ? (
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
              Connected
            </span>
          ) : (
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-destructive" />
              Disconnected
            </span>
          )}
        </div>
      </div>

      {isOnline && signalInfo.label === "Weak" && (
        <div className="mt-3 p-2 rounded-lg bg-warning/10 border border-warning/20 flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-warning animate-pulse" />
          <p className="text-[10px] text-warning font-medium">
            Weak signal detected. Consider improving WiFi coverage.
          </p>
        </div>
      )}
    </div>
  );
};

export default WifiStatusCard;
