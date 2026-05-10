import { useState } from "react";
import { Clock, Plus, Trash2, Fan, Lightbulb, Droplets, Zap } from "lucide-react";
import { Schedule } from "@/types/pond";

interface ScheduleSectionProps {
  schedules: Schedule[];
  onAdd: () => void;
  onToggle: (id: string, enabled: boolean) => void;
  onDelete: (id: string) => void;
}

const formatTime = (t: string) => {
  if (!t) return "--:--";
  const [h, m] = t.split(":").map(Number);
  const ampm = h >= 12 ? "PM" : "AM";
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${ampm}`;
};

const getRepeatLabel = (repeat: string) => {
  switch (repeat) {
    case "once": return "Once";
    case "daily": return "Daily";
    case "custom": return "Custom";
    default: return "Daily";
  }
};

const getDeviceIcon = (device: string) => {
  switch (device) {
    case "aerator": return <Fan size={18} />;
    case "light": return <Lightbulb size={18} />;
    case "motor": return <Droplets size={18} />;
    default: return <Zap size={18} />;
  }
};

const getDeviceLabel = (device: string) => {
  switch (device) {
    case "aerator": return "Aerator";
    case "light": return "Light";
    case "motor": return "Motor";
    default: return "Aerator";
  }
};

const ScheduleSection = ({ schedules, onAdd, onToggle, onDelete }: ScheduleSectionProps) => {
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const handleDelete = () => {
    if (deleteConfirmId) {
      onDelete(deleteConfirmId);
      setDeleteConfirmId(null);
    }
  };

  return (
    <div className="space-y-3 animate-fade-in-up" style={{ animationDelay: "0.3s" }}>
      <div className="flex items-center justify-between">
        <h2 className="font-extrabold text-foreground flex items-center gap-2">
          <Clock size={18} className="text-primary" /> Power Schedules
        </h2>
        <button onClick={onAdd} className="flex items-center gap-1 text-xs font-bold text-primary bg-primary/10 px-3.5 py-2 rounded-xl active:scale-95 transition-transform">
          <Plus size={14} /> Add
        </button>
      </div>

      {schedules.length === 0 ? (
        <div className="glass-card text-center py-10 text-muted-foreground text-sm">
          <Clock size={32} className="mx-auto mb-3 opacity-30" />
          No schedules yet
        </div>
      ) : (
        schedules.map((s) => (
          <div key={s.id} className="glass-card flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
              s.enabled ? "bg-primary/10" : "bg-muted"
            }`}>
              <Clock size={16} className={s.enabled ? "text-primary" : "text-muted-foreground"} />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-lg">{getDeviceIcon(s.device)}</span>
                <span className="font-bold text-foreground text-sm">
                  {formatTime(s.startTime)} → {formatTime(s.stopTime)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-1 bg-primary/10 text-primary text-xs rounded-full font-bold">
                  {getDeviceLabel(s.device)}
                </span>
                <span className="px-2 py-1 bg-secondary text-foreground text-xs rounded-full font-bold">
                  {getRepeatLabel(s.repeat)}
                </span>
                <span className={`px-2 py-1 text-xs rounded-full font-bold ${
                  s.enabled ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"
                }`}>
                  {s.enabled ? "Active" : "Inactive"}
                </span>
              </div>
            </div>
            <button
              onClick={() => onToggle(s.id, s.enabled)}
              className="toggle-track"
              data-state={s.enabled ? "on" : "off"}
            >
              <div className="toggle-thumb" />
            </button>
            <button onClick={() => setDeleteConfirmId(s.id)} className="text-muted-foreground hover:text-destructive transition-colors active:scale-90 p-1">
              <Trash2 size={14} />
            </button>
          </div>
        ))
      )}

      {deleteConfirmId && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-foreground/30 backdrop-blur-md" onClick={() => setDeleteConfirmId(null)}>
          <div className="glass-card-elevated w-[90%] max-w-[360px] p-6 space-y-4 animate-bounce-in" onClick={(e) => e.stopPropagation()}>
            <div className="w-16 h-16 rounded-2xl bg-destructive/10 flex items-center justify-center mx-auto">
              <Trash2 size={32} className="text-destructive" />
            </div>
            <h3 className="text-lg font-extrabold text-foreground text-center">Delete Schedule</h3>
            <p className="text-sm text-muted-foreground text-center">
              Are you sure you want to delete this schedule?
            </p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteConfirmId(null)} className="flex-1 pond-btn bg-secondary text-foreground">No</button>
              <button onClick={handleDelete} className="flex-1 pond-btn-danger">Yes</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ScheduleSection;
