import { useState } from "react";
import { createPortal } from "react-dom";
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
          <div key={s.id} className="glass-card p-2 sm:p-3 flex items-center gap-1.5 sm:gap-3">
            {/* Leading Icon Container (Fixed Size) */}
            <div className={`w-10 h-10 sm:w-12 sm:h-12 flex-shrink-0 rounded-xl flex items-center justify-center ${
              s.enabled ? "bg-primary/10" : "bg-muted"
            }`}>
              <div className={s.enabled ? "text-primary scale-90 sm:scale-100" : "text-muted-foreground scale-90 sm:scale-100"}>
                {getDeviceIcon(s.device)}
              </div>
            </div>
            
            {/* Time & Tags (Flex-1) */}
            <div className="flex-1 min-w-0 flex flex-col justify-center">
              <div className="flex items-center gap-1 sm:gap-1.5 mb-1 sm:mb-1.5">
                <Clock size={12} className="text-muted-foreground flex-shrink-0 sm:w-[14px] sm:h-[14px]" />
                <div className="font-bold text-foreground text-[11px] sm:text-[13px] leading-tight flex flex-wrap items-center gap-x-1">
                  <span className="whitespace-nowrap">{formatTime(s.startTime)}</span>
                  <span className="text-muted-foreground">-</span>
                  <span className="whitespace-nowrap">{formatTime(s.stopTime)}</span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
                <span className="px-1.5 sm:px-2 py-0.5 bg-primary/10 text-primary text-[9px] sm:text-[10px] rounded-full font-bold whitespace-nowrap">
                  {getDeviceLabel(s.device)}
                </span>
                <span className="px-1.5 sm:px-2 py-0.5 bg-secondary text-foreground text-[9px] sm:text-[10px] rounded-full font-bold whitespace-nowrap">
                  {getRepeatLabel(s.repeat)}
                </span>
                <span className={`px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[10px] rounded-full font-bold whitespace-nowrap ${
                  s.enabled ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
                }`}>
                  {s.enabled ? "Active" : "Inactive"}
                </span>
              </div>
            </div>
            
            {/* Toggle Switch (Flutter Style) */}
            <button
              onClick={() => onToggle(s.id, s.enabled)}
              className={`relative inline-flex h-5 w-9 sm:h-6 sm:w-11 flex-shrink-0 items-center rounded-full transition-colors duration-300 focus:outline-none ${s.enabled ? 'bg-green-500' : 'bg-red-500'}`}
              aria-checked={s.enabled}
              role="switch"
            >
              <span className={`inline-block h-3.5 w-3.5 sm:h-4 sm:w-4 transform rounded-full bg-white shadow transition-transform duration-300 ${s.enabled ? 'translate-x-4 sm:translate-x-6' : 'translate-x-1'}`} />
            </button>
            
            {/* Delete Button */}
            <button 
              onClick={() => setDeleteConfirmId(s.id)} 
              className="text-muted-foreground hover:text-destructive transition-colors active:scale-90 p-1 flex-shrink-0 sm:ml-1"
              aria-label="Delete schedule"
            >
              <Trash2 size={16} className="sm:w-[18px] sm:h-[18px]" />
            </button>
          </div>
        ))
      )}

      {deleteConfirmId && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setDeleteConfirmId(null)}>
          <div className="glass-card-elevated w-[90%] max-w-[340px] p-6 space-y-5 animate-bounce-in" onClick={(e) => e.stopPropagation()}>
            <div className="w-16 h-16 rounded-2xl bg-destructive/10 flex items-center justify-center mx-auto">
              <Trash2 size={32} className="text-destructive" />
            </div>
            <div className="text-center">
              <h3 className="text-xl font-extrabold text-foreground mb-2">Delete Schedule</h3>
              <p className="text-sm text-muted-foreground">
                Are you sure you want to delete this schedule? This action cannot be undone.
              </p>
            </div>
            <div className="flex gap-3 pt-2">
              <button onClick={() => setDeleteConfirmId(null)} className="flex-1 pond-btn bg-secondary text-foreground">Cancel</button>
              <button onClick={handleDelete} className="flex-1 pond-btn-danger">Delete</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default ScheduleSection;
