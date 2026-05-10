import { useNavigate } from "react-router-dom";
import { Activity, Fan, Lightbulb, Droplets } from "lucide-react";

interface DevicePanelProps {
  pondId: string;
  power: boolean;
  light: boolean;
  motor: boolean;
  isOnline: boolean;
  onToggleLight: () => void;
}

const deviceColorMap = {
  success: { bg: "bg-success/10", border: "border-success/20", icon: "bg-success/15 text-success" },
  accent: { bg: "bg-accent/10", border: "border-accent/20", icon: "bg-accent/15 text-accent" },
  warning: { bg: "bg-warning/10", border: "border-warning/20", icon: "bg-warning/15 text-warning" },
  primary: { bg: "bg-primary/10", border: "border-primary/20", icon: "bg-primary/15 text-primary" },
  destructive: { bg: "bg-destructive/10", border: "border-destructive/20", icon: "bg-destructive/15 text-destructive" },
};

const DevicePanel = ({ pondId, power, light, motor, isOnline, onToggleLight }: DevicePanelProps) => {
  const navigate = useNavigate();

  const devices = [
    { name: "Aerator", icon: <Fan size={20} />, active: power, color: "success" as const },
    { name: "Light", icon: <Lightbulb size={20} />, active: light, color: light ? "warning" as const : "primary" as const },
    { name: "Motor", icon: <Droplets size={20} />, active: motor, color: motor ? "primary" as const : "primary" as const },
  ];

  return (
    <div className="glass-card space-y-3 animate-fade-in-up" style={{ animationDelay: "0.1s" }}>
      <h3 className="font-extrabold text-foreground flex items-center gap-2">
        <Activity size={18} className="text-primary" /> Devices
      </h3>
      <div className="grid grid-cols-3 gap-2.5">
        {devices.map((device) => {
          const colors = deviceColorMap[device.color];
          return (
            <div
              key={device.name}
              className={`flex flex-col items-center gap-2 p-3.5 rounded-2xl transition-all duration-300 ${
                device.active
                  ? `${colors.bg} border ${colors.border} relative overflow-hidden`
                  : "bg-muted/40 border border-transparent"
              }`}
            >
              {device.active && (
                <div className={`absolute inset-0 rounded-2xl ${colors.bg} animate-pulse`} style={{ animationDuration: "2s" }} />
              )}
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-300 ${
                device.active ? colors.icon : "bg-muted text-muted-foreground"
              } relative z-10`}>
                {device.icon}
              </div>
              <div className="text-center">
                <p className="text-xs font-bold text-foreground">{device.name}</p>
                <p className="text-[10px] text-muted-foreground">{device.active ? "Active" : "Idle"}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default DevicePanel;
