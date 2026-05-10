import { useMemo } from "react";
import { Clock } from "lucide-react";

interface EventLog {
  id: string;
  type: string;
  message: string;
  timestamp: number;
}

interface YesterdayUsageProps {
  eventLogs: EventLog[];
}

const YesterdayUsage = ({ eventLogs }: YesterdayUsageProps) => {
  const yesterdayUsage = useMemo(() => {
    const now = new Date();
    const yesterdayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0).getTime();
    const yesterdayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0).getTime();

    const powerLogs = eventLogs
      .filter(e => e.type === "power" && e.timestamp >= yesterdayStart && e.timestamp < yesterdayEnd)
      .sort((a, b) => a.timestamp - b.timestamp);

    if (powerLogs.length === 0) return null;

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
    // If still ON at end of yesterday
    if (lastOnTime !== null) {
      totalMs += yesterdayEnd - lastOnTime;
    }

    const totalMin = Math.floor(totalMs / 60000);
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return { h, m, totalMin };
  }, [eventLogs]);

  return (
    <div className="glass-card animate-fade-in-up" style={{ animationDelay: "0.12s" }}>
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center">
          <Clock size={22} className="text-primary" />
        </div>
        <div className="flex-1">
          <p className="text-xs text-muted-foreground font-semibold">Yesterday Usage</p>
          <p className="text-xl font-extrabold text-foreground">
            {yesterdayUsage ? `${yesterdayUsage.h}h ${yesterdayUsage.m}m` : "No Data"}
          </p>
        </div>
      </div>
    </div>
  );
};

export default YesterdayUsage;
