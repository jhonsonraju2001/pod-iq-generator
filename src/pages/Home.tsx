import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { signOut } from "firebase/auth";
import { ref, onValue } from "firebase/database";
import { auth, db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { usePondMonitor } from "@/contexts/PondMonitorContext";
import PondCard from "@/components/PondCard";
import BottomNav from "@/components/BottomNav";
import { Pond } from "@/types/pond";
import { LogOut, Plus, Droplets, Wifi, WifiOff, Activity, Waves } from "lucide-react";

const Home = () => {
  const { user } = useAuth();
  const { pondStates } = usePondMonitor();
  const navigate = useNavigate();
  const [firstName, setFirstName] = useState("");
  const [ponds, setPonds] = useState<Pond[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    setLoading(true);
    const nameRef = ref(db, `/users/${user.uid}/name`);
    const unsub1 = onValue(nameRef, (snap) => {
      const fullName = snap.val() || "User";
      setFirstName(fullName.split(" ")[0]);
    });

    const pondsRef = ref(db, "/ponds");
    const unsub2 = onValue(pondsRef, (snap) => {
      const data = snap.val();
      if (!data) { setPonds([]); }
      else {
        const userPonds: Pond[] = Object.entries(data)
          .filter(([_, val]: any) => val.ownerUID === user.uid)
          .map(([id, val]: any) => ({ id, ...val }));
        setPonds(userPonds);
      }
      setLoading(false);
    });

    const notifRef = ref(db, `/users/${user.uid}/notifications`);
    const unsub3 = onValue(notifRef, (snap) => {
      const data = snap.val();
      if (!data) { setUnreadCount(0); return; }
      const list = Object.entries(data).map(([_, val]: any) => val);
      setUnreadCount(list.filter((n: any) => !n.read).length);
    });

    return () => { unsub1(); unsub2(); unsub3(); };
  }, [user]);

  const handleLogout = async () => {
    await signOut(auth);
    navigate("/login");
  };

  const onlineCount = ponds.filter(p => {
    const ps = pondStates[p.id];
    return ps?.status === "online";
  }).length;
  const offlineCount = ponds.length - onlineCount;

  if (loading) {
    return (
      <div className="min-h-screen bg-background safe-bottom flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-muted-foreground text-sm font-medium">Loading your ponds...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background safe-bottom">
      {/* Header */}
      <div className="glass-header px-5 pt-14 pb-12 rounded-b-[2.5rem]">
        <div className="relative z-10 max-w-[480px] mx-auto">
          <div className="flex items-center justify-between mb-8">
            <div>
              <p className="text-primary-foreground/60 text-xs font-medium tracking-wide uppercase">Welcome back</p>
              <h1 className="text-2xl font-extrabold text-primary-foreground mt-0.5">{firstName} 👋</h1>
            </div>
            <button
              onClick={handleLogout}
              className="w-11 h-11 rounded-2xl bg-primary-foreground/15 backdrop-blur-sm flex items-center justify-center transition-transform active:scale-90"
            >
              <LogOut size={18} className="text-primary-foreground" 
              />
            </button>
          </div>

          {/* Stats Row */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { value: ponds.length, label: "Total Ponds", icon: <Waves size={16} /> },
              { value: onlineCount, label: "Online", icon: <Wifi size={16} /> },
              { value: offlineCount, label: "Offline", icon: <WifiOff size={16} /> },
            ].map((stat, i) => (
              <div
                key={stat.label}
                className="bg-primary-foreground/10 backdrop-blur-md rounded-2xl p-3.5 text-center animate-fade-in-up border border-primary-foreground/10"
                style={{ animationDelay: `${i * 0.1}s` }}
              >
                <div className="flex items-center justify-center gap-1.5 mb-1 text-primary-foreground/70">
                  {stat.icon}
                </div>
                <p className="text-3xl font-black text-primary-foreground leading-none">{stat.value}</p>
                <p className="text-[10px] text-primary-foreground/60 font-medium mt-1">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="px-5 -mt-5 max-w-[480px] mx-auto space-y-4">
        {/* System Status */}
        <div className="glass-card-elevated p-4 flex items-center gap-3 animate-fade-in-up" style={{ animationDelay: "0.2s" }}>
          <div className={`w-10 h-10 rounded-2xl flex items-center justify-center ${
            onlineCount > 0 ? "bg-success/15" : "bg-muted"
          }`}>
            <Activity size={20} className={onlineCount > 0 ? "text-success" : "text-muted-foreground"} />
          </div>
          <div className="flex-1">
            <p className="font-bold text-foreground text-sm">System Status</p>
            <p className="text-[11px] text-muted-foreground">
              {onlineCount > 0 ? `${onlineCount} device${onlineCount > 1 ? "s" : ""} active` : "All devices offline"}
            </p>
          </div>
          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold ${
            onlineCount > 0 ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"
          }`}>
            <span className={onlineCount > 0 ? "status-dot-online" : "status-dot-offline"} />
            {onlineCount > 0 ? "Healthy" : "Alert"}
          </div>
        </div>

        {/* Your Ponds */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Droplets size={20} className="text-primary" />
              <h2 className="text-lg font-extrabold text-foreground">Your Ponds</h2>
            </div>
            <span className="text-[10px] font-bold text-muted-foreground bg-muted px-2.5 py-1 rounded-full">
              {ponds.length} device{ponds.length !== 1 ? "s" : ""}
            </span>
          </div>

          {ponds.length === 0 ? (
            <div className="glass-card-elevated text-center py-16 space-y-5 animate-bounce-in">
              <div className="w-24 h-24 rounded-[2rem] bg-gradient-to-br from-primary/10 to-accent/10 flex items-center justify-center mx-auto animate-float">
                <Droplets size={44} className="text-primary" />
              </div>
              <div>
                <p className="font-extrabold text-foreground text-xl">No devices yet</p>
                <p className="text-sm text-muted-foreground mt-2">Link your ESP32 device to start monitoring</p>
              </div>
              <button
                onClick={() => navigate("/add-device")}
                className="pond-btn-primary max-w-[220px] mx-auto flex items-center justify-center gap-2"
              >
                <Plus size={18} /> Add Device
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {ponds.map((pond, i) => (
                <div
                  key={pond.id}
                  className="animate-slide-in-bottom"
                  style={{ animationDelay: `${i * 0.08}s` }}
                >
                  <PondCard pond={pond} currentUID={user!.uid} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <BottomNav />
    </div>
  );
};

export default Home;
