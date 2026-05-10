import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ref, onValue, set, remove } from "firebase/database";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { updatePassword, EmailAuthProvider, reauthenticateWithCredential } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { ArrowLeft, Shield, Key, Moon, Sun, ChevronRight, Trash2, UserCheck, AlertTriangle, Bell, Database } from "lucide-react";
import { getTheme, setTheme as applyTheme } from "@/lib/theme";
import { requestNotificationPermission } from "@/lib/fcm";
import { registerOneSignal, promptForNativeNotifications, isGoNative } from "@/lib/onesignal";
import { isNativeApp } from "@/lib/nativeNotifications";
import { startDangerSiren, stopDangerSiren, isSirenPlaying } from "@/lib/audioAlerts";
import BottomNav from "@/components/BottomNav";
import TransferOwnershipModal from "@/components/TransferOwnershipModal";
import { Pond } from "@/types/pond";

const SettingsPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [darkMode, setDarkMode] = useState(getTheme() === "dark");
  const [showChangePw, setShowChangePw] = useState(false);
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [pwError, setPwError] = useState("");
  const [pwSuccess, setPwSuccess] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);
  const [ponds, setPonds] = useState<Pond[]>([]);
  const [showTransfer, setShowTransfer] = useState<{ pondId: string; pondName: string } | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<Pond | null>(null);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission>("default");
  const [hasDbToken, setHasDbToken] = useState<boolean | null>(null);

  useEffect(() => {
    if (!user) return;
    const settingsRef = ref(db, `/users/${user.uid}/settings`);
    const unsub = onValue(settingsRef, (snap) => {
      const data = snap.val() || {};
    });
    const pondsRef = ref(db, "/ponds");
    const unsub2 = onValue(pondsRef, (snap) => {
      const data = snap.val();
      if (!data) { setPonds([]); return; }
      const userPonds: Pond[] = Object.entries(data)
        .filter(([_, val]: any) => val.ownerUID === user.uid)
        .map(([id, val]: any) => ({ id, ...val }));
      setPonds(userPonds);
    });
    if (!isNativeApp() && window.Notification) {
      setNotifPermission(Notification.permission);
    } else if (isNativeApp()) {
      // On native, Capacitor handles notifications — always show as granted once user logged in
      setNotifPermission("granted");
    }

    // Check if OneSignal player ID OR FCM token exists in DB
    const osRef = ref(db, `users/${user.uid}/oneSignalPlayerId`);
    const fcmRef = ref(db, `users/${user.uid}/fcmToken`);
    let osVal: string | null = null;
    let fcmVal: string | null = null;
    const recompute = () => setHasDbToken(!!(osVal || fcmVal));
    const unsubOs = onValue(osRef, (snap) => { osVal = snap.val(); recompute(); });
    const unsub3 = onValue(fcmRef, (snap) => { fcmVal = snap.val(); recompute(); });

    return () => { unsub(); unsub2(); unsub3(); unsubOs(); };
  }, [user]);

  const updateSetting = (key: string, value: boolean) => {
    if (!user) return;
    set(ref(db, `/users/${user.uid}/settings/${key}`), value);
  };

  const handleDarkMode = (on: boolean) => {
    setDarkMode(on);
    applyTheme(on ? "dark" : "light");
    if (user) set(ref(db, `/users/${user.uid}/settings/darkMode`), on);
  };

  const handleChangePassword = async () => {
    if (!user || !user.email) return;
    if (newPw.length < 6) { setPwError("Password must be at least 6 characters."); return; }
    setPwError("");
    setPwLoading(true);
    try {
      const cred = EmailAuthProvider.credential(user.email, currentPw);
      await reauthenticateWithCredential(user, cred);
      await updatePassword(user, newPw);
      setPwSuccess(true);
      setTimeout(() => { setShowChangePw(false); setPwSuccess(false); setCurrentPw(""); setNewPw(""); }, 1500);
    } catch {
      setPwError("Current password is incorrect or action failed.");
    } finally {
      setPwLoading(false);
    }
  };

  const handleDeletePond = async (pondId: string) => {
    await remove(ref(db, `/ponds/${pondId}`));
    setShowDeleteConfirm(null);
  };

  const handleEnableNotifications = async () => {
    if (!user) return;

    // NATIVE Capacitor app — notifications already set up via nativeNotifications.ts on login
    // Just show the current status; don't call web browser APIs
    if (isNativeApp()) {
      setNotifPermission("granted");
      setHasDbToken(true);
      return;
    }

    // PRIMARY: OneSignal (works in browser + Median)
    try {
      await registerOneSignal(user.uid);
      await promptForNativeNotifications();
    } catch (e) {
      console.warn("[Settings] OneSignal enable failed:", e);
    }
    // FALLBACK: FCM (web only)
    if (!isGoNative()) {
      const granted = await requestNotificationPermission(user.uid);
      if (granted) setNotifPermission("granted");
    }
    if (window.Notification) {
      setNotifPermission(Notification.permission);
    }
  };

  const toggleRow = (icon: React.ReactNode, label: string, desc: string, value: boolean, onChange: (v: boolean) => void) => (
    <div className="flex items-center gap-3 py-4">
      <div className="w-10 h-10 rounded-2xl bg-primary/10 flex items-center justify-center text-primary shrink-0">{icon}</div>
      <div className="flex-1 min-w-0">
        <p className="font-bold text-foreground text-sm">{label}</p>
        <p className="text-[11px] text-muted-foreground">{desc}</p>
      </div>
      <button
        onClick={() => onChange(!value)}
        className="toggle-track shrink-0"
        data-state={value ? "on" : "off"}
      >
        <div className="toggle-thumb" />
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-background safe-bottom">
      <div className="glass-header px-5 pt-12 pb-8 rounded-b-[2.5rem]">
        <div className="relative z-10 flex items-center gap-3 max-w-[480px] mx-auto">
          <button onClick={() => navigate("/home")} className="w-10 h-10 rounded-2xl bg-primary-foreground/15 backdrop-blur-sm flex items-center justify-center active:scale-90 transition-transform">
            <ArrowLeft size={20} className="text-primary-foreground" />
          </button>
          <h1 className="text-xl font-extrabold text-primary-foreground">Settings</h1>
        </div>
      </div>

      <div className="px-5 -mt-5 max-w-[480px] mx-auto space-y-4">

        {/* Settings */}
        <div className="glass-card divide-y divide-border/30 animate-fade-in-up" style={{ animationDelay: "0.1s" }}>
          {toggleRow(darkMode ? <Moon size={20} /> : <Sun size={20} />, "Dark Mode", "Switch appearance", darkMode, handleDarkMode)}
        </div>

        {/* Notifications Setup */}
        <div className="glass-card p-4 animate-fade-in-up" style={{ animationDelay: "0.12s" }}>
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
              notifPermission === "granted" && hasDbToken 
                ? "bg-emerald-500/10 text-emerald-500" 
                : "bg-amber-500/10 text-amber-500"
            }`}>
              <Bell size={20} />
            </div>
            <div className="flex-1">
              <p className="font-bold text-foreground text-sm">Push Notifications</p>
              <p className="text-[11px] text-muted-foreground">
                {notifPermission === "granted" && hasDbToken 
                  ? "✅ Notifications are Active" 
                  : notifPermission === "granted" && !hasDbToken
                    ? "⚠️ Connection Repair Needed"
                    : "Status: Disabled / Not Configured"}
              </p>
            </div>
            
            {/* Case 1: Perm not granted -> Show Enable */}
            {notifPermission !== "granted" && (
              <button 
                onClick={handleEnableNotifications}
                className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-[11px] font-bold active:scale-95 transition-transform"
              >
                Enable
              </button>
            )}

            {/* Case 2: Perm granted but no token in DB -> Show Repair */}
            {notifPermission === "granted" && !hasDbToken && hasDbToken !== null && (
              <button 
                onClick={handleEnableNotifications}
                className="px-4 py-2 rounded-xl bg-amber-500 text-white text-[11px] font-bold active:scale-95 transition-transform"
              >
                Repair
              </button>
            )}

            {/* Case 3: Fully active -> Show refresh button (optional but good for troubleshooting) */}
            {notifPermission === "granted" && hasDbToken && (
               <button 
                onClick={handleEnableNotifications}
                className="p-2 rounded-xl bg-muted text-muted-foreground active:scale-95 transition-transform"
                title="Refresh Connection"
               >
                 <ChevronRight size={16} />
               </button>
            )}
          </div>
        </div>

        {/* Change Password */}
        <button
          onClick={() => setShowChangePw(!showChangePw)}
          className="glass-card-interactive w-full flex items-center gap-3 text-left p-4 animate-fade-in-up"
          style={{ animationDelay: "0.15s" }}
        >
          <div className="w-10 h-10 rounded-2xl bg-accent/10 flex items-center justify-center text-accent"><Key size={20} /></div>
          <div className="flex-1">
            <p className="font-bold text-foreground text-sm">Change Password</p>
            <p className="text-[11px] text-muted-foreground">Update your account password</p>
          </div>
          <ChevronRight size={16} className={`text-muted-foreground transition-transform ${showChangePw ? "rotate-90" : ""}`} />
        </button>

        {showChangePw && (
          <div className="glass-card space-y-3 animate-fade-in-up">
            {pwSuccess ? (
              <p className="text-success font-bold text-center py-6 text-lg">✅ Password updated!</p>
            ) : (
              <>
                {pwError && <p className="text-destructive text-sm bg-destructive/10 rounded-2xl p-3 border border-destructive/20">{pwError}</p>}
                <input type="password" placeholder="Current Password" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} className="pond-input" />
                <input type="password" placeholder="New Password" value={newPw} onChange={(e) => setNewPw(e.target.value)} className="pond-input" />
                <button onClick={handleChangePassword} disabled={pwLoading} className="pond-btn-primary flex items-center justify-center gap-2">
                  {pwLoading ? <div className="w-5 h-5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" /> : "Update Password"}
                </button>
              </>
            )}
          </div>
        )}
        {/* Privacy & Safety */}
        <div className="space-y-3 animate-fade-in-up" style={{ animationDelay: "0.18s" }}>
          <button
            onClick={() => navigate("/privacy")}
            className="glass-card-interactive w-full flex items-center gap-3 text-left p-4"
          >
            <div className="w-10 h-10 rounded-2xl bg-primary/10 flex items-center justify-center text-primary"><Shield size={20} /></div>
            <div className="flex-1">
              <p className="font-bold text-foreground text-sm">Privacy Policy</p>
              <p className="text-[11px] text-muted-foreground">Read our privacy practices</p>
            </div>
            <ChevronRight size={16} className="text-muted-foreground" />
          </button>

          <button
            onClick={() => navigate("/data-safety")}
            className="glass-card-interactive w-full flex items-center gap-3 text-left p-4"
          >
            <div className="w-10 h-10 rounded-2xl bg-cyan-500/10 flex items-center justify-center text-cyan-500"><Database size={20} /></div>
            <div className="flex-1">
              <p className="font-bold text-foreground text-sm">Data Safety</p>
              <p className="text-[11px] text-muted-foreground">Information about your data</p>
            </div>
            <ChevronRight size={16} className="text-muted-foreground" />
          </button>
        </div>
        {/* Pond Management / Danger Zone */}
        {ponds.length > 0 && (
          <div className="space-y-3 animate-fade-in-up" style={{ animationDelay: "0.2s" }}>
            <div className="flex items-center gap-2 px-1">
              <AlertTriangle size={16} className="text-destructive" />
              <h2 className="text-sm font-extrabold text-foreground">Pond Management</h2>
            </div>
            <div className="glass-card divide-y divide-border/30">
              {ponds.map((pond) => (
                <div key={pond.id} className="py-3 first:pt-0 last:pb-0">
                  <p className="font-bold text-foreground text-sm mb-2">{pond.pondName}</p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setShowTransfer({ pondId: pond.id, pondName: pond.pondName })}
                      className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-accent/10 text-accent text-xs font-bold active:scale-95 transition-transform"
                    >
                      <UserCheck size={14} /> Transfer Ownership
                    </button>
                    <button
                      onClick={() => setShowDeleteConfirm(pond)}
                      className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-destructive/10 text-destructive text-xs font-bold active:scale-95 transition-transform"
                    >
                      <Trash2 size={14} /> Delete Device
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {showTransfer && (
        <TransferOwnershipModal open={true} onClose={() => setShowTransfer(null)} pondId={showTransfer.pondId} pondName={showTransfer.pondName} />
      )}

      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 backdrop-blur-md" onClick={() => setShowDeleteConfirm(null)}>
          <div className="glass-card-elevated w-[90%] max-w-[360px] p-6 space-y-4 animate-bounce-in" onClick={(e) => e.stopPropagation()}>
            <div className="w-16 h-16 rounded-2xl bg-destructive/10 flex items-center justify-center mx-auto">
              <Trash2 size={32} className="text-destructive" />
            </div>
            <h3 className="text-lg font-extrabold text-foreground text-center">Delete Device</h3>
            <p className="text-sm text-muted-foreground text-center">
              Remove <strong>{showDeleteConfirm.pondName}</strong>? This cannot be undone.
            </p>
            <div className="flex gap-3">
              <button onClick={() => setShowDeleteConfirm(null)} className="flex-1 pond-btn bg-secondary text-foreground">Cancel</button>
              <button onClick={() => handleDeletePond(showDeleteConfirm.id)} className="flex-1 pond-btn-danger">Delete</button>
            </div>
          </div>
        </div>
      )}

      <BottomNav />
    </div>
  );
};

export default SettingsPage;
