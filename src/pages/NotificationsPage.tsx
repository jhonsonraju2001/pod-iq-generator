import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ref, onValue, set, update } from "firebase/database";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { ArrowLeft, Bell, WifiOff, Zap, UserCheck, Clock, AlertTriangle, Wifi, RefreshCw, CheckCircle } from "lucide-react";
import BottomNav from "@/components/BottomNav";
import { ALLOWED_ALERT_TYPES } from "@/lib/constants";
import { cleanupOldNotifications } from "@/lib/notificationCleanup";

interface AppNotification {
  id: string;
  type: string;
  message: string;
  timestamp: number;
  read: boolean;
  pondId?: string;
}

// Removed duplicate ALLOWED_ALERT_TYPES - now imported from @/lib/constants

const getNotificationUI = (n: AppNotification) => {
  const msg = n.message.toLowerCase();
  
  // 1. High-Priority Message Overrides (Handles Legacy 'offline'/'power' types correctly)
  if (msg.includes("reconnected") || msg.includes("back online") || msg.includes("restored")) {
    if (msg.includes("wifi")) return { icon: <Wifi size={18} />, color: "text-success", bg: "bg-success/10" };
    if (msg.includes("power")) return { icon: <Zap size={18} />, color: "text-success", bg: "bg-success/10" };
    if (msg.includes("device")) return { icon: <RefreshCw size={18} />, color: "text-success", bg: "bg-success/10" };
    return { icon: <CheckCircle size={18} />, color: "text-success", bg: "bg-success/10" };
  }
  
  if (msg.includes("disconnected") || msg.includes("offline") || msg.includes("failure") || msg.includes("stopped")) {
    if (msg.includes("critical") || msg.includes("stopped")) {
       return { icon: <AlertTriangle size={18} className="animate-pulse" />, color: "text-warning", bg: "bg-warning/10" };
    }
    if (msg.includes("wifi")) return { icon: <WifiOff size={18} />, color: "text-destructive", bg: "bg-destructive/10" };
    if (msg.includes("power")) return { icon: <Zap size={18} />, color: "text-destructive", bg: "bg-destructive/10" };
    return { icon: <WifiOff size={18} />, color: "text-destructive", bg: "bg-destructive/10" };
  }

  // 2. Type-based Mapping (For specific new types)
  switch (n.type) {
    case "wifi_reconnected": return { icon: <Wifi size={18} />, color: "text-success", bg: "bg-success/10" };
    case "wifi_disconnected": return { icon: <WifiOff size={18} />, color: "text-destructive", bg: "bg-destructive/10" };
    case "power_restored": return { icon: <Zap size={18} />, color: "text-success", bg: "bg-success/10" };
    case "power_offline": return { icon: <Zap size={18} />, color: "text-destructive", bg: "bg-destructive/10" };
    case "device_reconnected": return { icon: <RefreshCw size={18} />, color: "text-success", bg: "bg-success/10" };
    case "critical_danger": return { icon: <AlertTriangle size={18} className="animate-pulse" />, color: "text-warning", bg: "bg-warning/10" };
    case "transfer": return { icon: <UserCheck size={18} />, color: "text-primary", bg: "bg-primary/10" };
    case "schedule": return { icon: <Clock size={18} />, color: "text-primary", bg: "bg-primary/10" };
    case "alert": return { icon: <AlertTriangle size={18} />, color: "text-warning", bg: "bg-warning/10" };
    default: return { icon: <Bell size={18} />, color: "text-muted-foreground", bg: "bg-muted/50" };
  }
};

const NotificationsPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  useEffect(() => {
    if (!user) return;
    const notifRef = ref(db, `/users/${user.uid}/notifications`);
    const unsub = onValue(notifRef, (snap) => {
      const data = snap.val();
      if (!data) { setNotifications([]); return; }
      const list: AppNotification[] = Object.entries(data)
        .map(([id, val]: any) => ({ id, ...val }))
        .filter((n) => ALLOWED_ALERT_TYPES.includes(n.type))
        .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      setNotifications(list);
    });
    return () => unsub();
  }, [user]);

  useEffect(() => {
    if (user) {
      cleanupOldNotifications(user.uid);
    }
  }, [user]);

  const markRead = (id: string) => {
    if (!user) return;
    set(ref(db, `/users/${user.uid}/notifications/${id}/read`), true);
  };

  const markAllRead = () => {
    if (!user || notifications.length === 0) return;
    
    const updates: any = {};
    notifications.forEach((n) => {
      if (!n.read) {
        updates[`/users/${user.uid}/notifications/${n.id}/read`] = true;
      }
    });

    if (Object.keys(updates).length > 0) {
      update(ref(db), updates);
    }
  };

  const timeAgo = (ts: number) => {
    const diff = Date.now() - ts;
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  };

  return (
    <div className="min-h-screen bg-background safe-bottom">
      <div className="glass-header px-5 pt-12 pb-8 rounded-b-[2.5rem]">
        <div className="relative z-10 flex items-center gap-3 max-w-[480px] mx-auto">
          <button onClick={() => navigate("/home")} className="w-10 h-10 rounded-2xl bg-primary-foreground/15 backdrop-blur-sm flex items-center justify-center active:scale-90 transition-transform">
            <ArrowLeft size={20} className="text-primary-foreground" />
          </button>
          <h1 className="text-xl font-extrabold text-primary-foreground flex-1">Notifications</h1>
          {notifications.some((n) => !n.read) && (
            <button onClick={markAllRead} className="text-[10px] font-bold text-primary-foreground/80 bg-primary-foreground/15 backdrop-blur-sm px-3 py-1.5 rounded-xl active:scale-95 transition-transform">
              Mark all read
            </button>
          )}
        </div>
      </div>

      <div className="px-5 -mt-5 max-w-[480px] mx-auto space-y-2">
        {notifications.length === 0 ? (
          <div className="glass-card-elevated text-center py-16 space-y-4 animate-bounce-in">
            <div className="w-20 h-20 rounded-[1.5rem] bg-muted/50 flex items-center justify-center mx-auto">
              <Bell size={36} className="text-muted-foreground/40" />
            </div>
            <p className="font-extrabold text-foreground text-lg">No notifications</p>
            <p className="text-sm text-muted-foreground">You're all caught up!</p>
          </div>
        ) : (
          notifications.map((n, i) => {
            const ui = getNotificationUI(n);
            return (
              <button
                key={n.id}
                onClick={() => markRead(n.id)}
                className={`glass-card w-full flex items-start gap-3 text-left transition-all duration-300 animate-slide-in-bottom ${
                  !n.read ? "border-l-4 border-primary" : "opacity-50"
                }`}
                style={{ animationDelay: `${i * 0.04}s` }}
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center mt-0.5 shrink-0 ${
                  !n.read ? ui.bg : "bg-muted/50"
                }`}>
                  <div className={ui.color}>{ui.icon}</div>
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-semibold ${!n.read ? "text-foreground" : "text-muted-foreground"}`}>{n.message}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">{timeAgo(n.timestamp)}</p>
                </div>
                {!n.read && <div className="w-2.5 h-2.5 rounded-full bg-primary mt-2 shrink-0 animate-pulse-glow" />}
              </button>
            );
          })
        )}
      </div>

      <BottomNav />
    </div>
  );
};

export default NotificationsPage;
