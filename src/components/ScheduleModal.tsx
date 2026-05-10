import { useState } from "react";
import { ref, push } from "firebase/database";
import { db } from "@/lib/firebase";

interface ScheduleModalProps {
  open: boolean;
  onClose: () => void;
}

const ScheduleModal = ({ open, onClose }: ScheduleModalProps) => {
  const [time, setTime] = useState("");
  const [action, setAction] = useState<"ON" | "OFF">("ON");
  const [repeat, setRepeat] = useState<"Once" | "Daily" | "Weekly">("Once");

  const handleSave = async () => {
    if (!time) return;
    const schedulesRef = ref(db, "/device/schedules");
    await push(schedulesRef, { time, action, repeat });
    setTime("");
    setAction("ON");
    setRepeat("Once");
    onClose();
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/30 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full max-w-[480px] bg-card rounded-t-3xl p-6 space-y-5 animate-in slide-in-from-bottom duration-300"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-muted rounded-full mx-auto" />
        <h3 className="text-lg font-bold text-foreground">Add Schedule</h3>

        <div>
          <label className="text-sm font-semibold text-muted-foreground mb-1 block">Time</label>
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="pond-input" />
        </div>

        <div>
          <label className="text-sm font-semibold text-muted-foreground mb-2 block">Action</label>
          <div className="flex gap-3">
            <button
              onClick={() => setAction("ON")}
              className={`flex-1 py-3 rounded-xl font-bold text-sm transition-all ${
                action === "ON" ? "bg-success text-success-foreground" : "bg-secondary text-muted-foreground"
              }`}
            >ON</button>
            <button
              onClick={() => setAction("OFF")}
              className={`flex-1 py-3 rounded-xl font-bold text-sm transition-all ${
                action === "OFF" ? "bg-destructive text-destructive-foreground" : "bg-secondary text-muted-foreground"
              }`}
            >OFF</button>
          </div>
        </div>

        <div>
          <label className="text-sm font-semibold text-muted-foreground mb-2 block">Repeat</label>
          <div className="flex gap-2">
            {(["Once", "Daily", "Weekly"] as const).map((r) => (
              <button
                key={r}
                onClick={() => setRepeat(r)}
                className={`flex-1 py-3 rounded-xl font-semibold text-sm transition-all ${
                  repeat === r ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"
                }`}
              >{r}</button>
            ))}
          </div>
        </div>

        <div className="flex gap-3 pt-2">
          <button onClick={onClose} className="flex-1 pond-btn bg-secondary text-foreground">Cancel</button>
          <button onClick={handleSave} className="flex-1 pond-btn-primary">Save Schedule</button>
        </div>
      </div>
    </div>
  );
};

export default ScheduleModal;
