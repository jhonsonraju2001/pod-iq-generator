/**
 * ForegroundAlertBanner — fixed top banner that appears whenever ANY pond
 * is in critical/offline state. Provides a visible alert + STOP ALARM button
 * so users always know an alarm is sounding and can silence it.
 */
import { useMemo } from "react";
import { AlertTriangle, BellOff } from "lucide-react";
import { ref, set } from "firebase/database";
import { db } from "@/lib/firebase";
import { usePondMonitor } from "@/contexts/PondMonitorContext";
import { stopDangerSiren } from "@/lib/audioAlerts";
import { Button } from "@/components/ui/button";

const ForegroundAlertBanner = () => {
  const { pondStates } = usePondMonitor();

  const criticalPonds = useMemo(
    () =>
      Object.values(pondStates).filter(
        (p) => p.status === "offline" && !p.isAlertSilenced,
      ),
    [pondStates],
  );

  if (criticalPonds.length === 0) return null;

  const handleSilenceAll = async () => {
    for (const p of criticalPonds) {
      stopDangerSiren(p.pondId);
      try {
        await set(ref(db, `ponds/${p.pondId}/status/isAlertSilenced`), true);
      } catch (e) {
        console.warn("[Alert] Silence failed:", e);
      }
    }
  };

  const names = criticalPonds.map((p) => p.pondName).join(", ");

  return (
    <div className="fixed top-0 left-0 right-0 z-[9999] bg-destructive text-destructive-foreground shadow-lg animate-pulse">
      <div className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-3">
        <AlertTriangle className="w-6 h-6 flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="font-bold text-sm leading-tight">
            🚨 CRITICAL — Power Failure
          </p>
          <p className="text-xs opacity-90 truncate">
            {names} need{criticalPonds.length === 1 ? "s" : ""} attention
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          onClick={handleSilenceAll}
          className="flex-shrink-0 gap-1.5"
        >
          <BellOff className="w-4 h-4" />
          Stop Alarm
        </Button>
      </div>
    </div>
  );
};

export default ForegroundAlertBanner;
