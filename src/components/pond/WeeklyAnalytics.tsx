import { useMemo, useState } from "react";
import { Activity, ChevronDown } from "lucide-react";

interface EventLog {
  id: string;
  type: string;
  message: string;
  timestamp: number;
}

interface WeeklyAnalyticsProps {
  eventLogs: EventLog[];
}

type DeviceType = "aerator" | "motor";

const WeeklyAnalytics = ({ eventLogs }: WeeklyAnalyticsProps) => {
  const [selectedDevice, setSelectedDevice] = useState<DeviceType>("aerator");

  const weeklyData = useMemo(() => {
    const now = new Date();
    const days: { label: string; minutes: number }[] = [];

    const deviceKeyword = selectedDevice === "aerator" ? "aerator" : "motor";

    for (let i = 6; i >= 0; i--) {
      const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i, 0, 0, 0).getTime();
      const dayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i + 1, 0, 0, 0).getTime();
      const dayLabel = new Date(dayStart).toLocaleDateString("en-US", { weekday: "short" });

      const powerLogs = eventLogs
        .filter(e => e.type === "power" && e.timestamp >= dayStart && e.timestamp < dayEnd)
        .filter(e => e.message.toLowerCase().includes(deviceKeyword))
        .sort((a, b) => a.timestamp - b.timestamp);

      let totalMs = 0;
      let lastOnTime: number | null = null;

      for (const log of powerLogs) {
        const isOn = log.message.toLowerCase().includes("on");
        if (isOn) {
          lastOnTime = log.timestamp;
        } else if (lastOnTime !== null) {
          totalMs += log.timestamp - lastOnTime;
          lastOnTime = null;
        }
      }
      if (lastOnTime !== null) {
        const cap = i === 0 ? Date.now() : dayEnd;
        totalMs += cap - lastOnTime;
      }

      days.push({ label: dayLabel, minutes: Math.floor(totalMs / 60000) });
    }

    return days;
  }, [eventLogs, selectedDevice]);

  const maxMinutes = Math.max(...weeklyData.map(d => d.minutes), 1);

  const deviceLabel = selectedDevice === "aerator" ? "Aerator" : "Motor";

  return (
    <div className="glass-card space-y-4 animate-fade-in-up" style={{ animationDelay: "0.15s" }}>
      <div className="flex items-center justify-between">
        <h3 className="font-extrabold text-foreground flex items-center gap-2">
          <Activity size={18} className="text-primary" /> Weekly Analytics
        </h3>
        <div className="relative">
          <select
            value={selectedDevice}
            onChange={(e) => setSelectedDevice(e.target.value as DeviceType)}
            className="pond-input text-xs py-1.5 pr-8 pl-3 appearance-none cursor-pointer"
            style={{ minWidth: "100px" }}
          >
            <option value="aerator">Aerator</option>
            <option value="motor">Motor</option>
          </select>
          <ChevronDown size={14} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
        </div>
      </div>
      <div className="flex items-end gap-2 h-32">
        {weeklyData.map((day, idx) => {
          const heightPct = maxMinutes > 0 ? (day.minutes / maxMinutes) * 100 : 0;
          const hours = Math.floor(day.minutes / 60);
          const mins = day.minutes % 60;
          return (
            <div key={idx} className="flex-1 flex flex-col items-center gap-1">
              <span className="text-[9px] font-bold text-muted-foreground">
                {day.minutes > 0 ? (hours > 0 ? `${hours}h` : `${mins}m`) : ""}
              </span>
              <div className="w-full rounded-xl bg-muted/50 relative" style={{ height: "80px" }}>
                <div
                  className="absolute bottom-0 left-0 right-0 rounded-xl bg-gradient-to-t from-primary to-primary-light transition-all duration-500"
                  style={{ height: `${Math.max(heightPct, 4)}%`, opacity: heightPct > 0 ? 1 : 0.2 }}
                />
              </div>
              <span className="text-[10px] font-bold text-muted-foreground">{day.label}</span>
            </div>
          );
        })}
      </div>
      <p className="text-[10px] text-muted-foreground text-center">{deviceLabel} runtime (last 7 days)</p>
    </div>
  );
};

export default WeeklyAnalytics;