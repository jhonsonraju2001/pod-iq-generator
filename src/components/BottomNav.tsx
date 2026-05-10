import { useNavigate, useLocation } from "react-router-dom";
import { Home, Plus, Bell, Settings, Phone } from "lucide-react";
import { useEffect, useState } from "react";
import { ref, onValue } from "firebase/database";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { ALLOWED_ALERT_TYPES } from "@/lib/constants";

const navItems = [
  { icon: Home, label: "Home", path: "/home" },
  { icon: Bell, label: "Alerts", path: "/notifications" },
  { icon: Plus, label: "Add", path: "/add-device", isCenter: true },
  { icon: Settings, label: "Settings", path: "/settings" },
  { icon: Phone, label: "Contact", path: "/contact" },
];

const BottomNav = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user) return;

    const notifRef = ref(db, `users/${user.uid}/notifications`);

    const unsubscribe = onValue(notifRef, (snapshot) => {
      const data = snapshot.val();
      if (!data) {
        setUnreadCount(0);
        return;
      }

      // Count only unread notifications of allowed types
      const count = Object.values(data).filter((n: any) => 
        !n.read && ALLOWED_ALERT_TYPES.includes(n.type)
      ).length;
      
      setUnreadCount(count);
    });

    return () => unsubscribe();
  }, [user]);

  return (
    <nav className="bottom-nav">
      <div className="max-w-[480px] mx-auto flex items-end justify-around px-2 pt-2 pb-2">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;
          const Icon = item.icon;
          const isBell = item.label === "Alerts";

          if (item.isCenter) {
            return (
              <button
                key={item.path}
                onClick={() => navigate(item.path)}
                className="relative -mt-5 flex flex-col items-center"
              >
                <div
                  className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-primary-light text-primary-foreground flex items-center justify-center shadow-lg active:scale-90 transition-transform"
                  style={{ boxShadow: "var(--glow-primary)" }}
                >
                  <Icon size={24} />
                </div>
                <span className="text-[10px] font-semibold text-primary mt-1">{item.label}</span>
              </button>
            );
          }

          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={`flex flex-col items-center gap-0.5 py-1 px-3 rounded-xl transition-all duration-200 active:scale-90 ${
                isActive ? "text-primary" : "text-muted-foreground"
              }`}
            >
              <div className={`relative p-1.5 rounded-xl transition-all duration-300 ${isActive ? "bg-primary/10" : ""}`}>
                <Icon size={20} strokeWidth={isActive ? 2.5 : 2} />
                
                {isBell && unreadCount > 0 && (
                  <div className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold flex items-center justify-center shadow-sm animate-bounce-in">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </div>
                )}

                {isActive && (
                  <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-primary" />
                )}
              </div>
              <span className={`text-[10px] font-semibold ${isActive ? "text-primary" : ""}`}>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomNav;
