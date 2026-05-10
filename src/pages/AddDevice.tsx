import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ref, get, update } from "firebase/database";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { ArrowLeft, Cpu, CheckCircle, Wifi } from "lucide-react";
import BottomNav from "@/components/BottomNav";

const AddDevice = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [pondId, setPondId] = useState("");
  const [pondName, setPondName] = useState("");
  const [deviceIP, setDeviceIP] = useState("");
  const [location, setLocation] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError("");

    if (!pondId.trim() || !pondName.trim() || !deviceIP.trim()) {
      setError("Pond ID, Pond Name, and Device IP are required.");
      return;
    }

    setLoading(true);
    try {
      const pondRef = ref(db, `/ponds/${pondId}`);
      const snap = await get(pondRef);

      if (snap.exists()) {
        const data = snap.val();
        if (data.ownerUID && data.ownerUID !== user.uid) {
          setError("This device has already been claimed by another user.");
          setLoading(false);
          return;
        }
      }

      await update(ref(db, `/ponds/${pondId}`), {
        ownerUID: user.uid,
        pondName: pondName.trim(),
        deviceIP: deviceIP.trim(),
        location: location.trim() || null,
      });

      setSuccess(true);
      setTimeout(() => navigate("/home"), 1500);
    } catch (err) {
      setError("Failed to link device. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background safe-bottom">
      <div className="glass-header px-5 pt-12 pb-8 rounded-b-[2.5rem]">
        <div className="relative z-10 flex items-center gap-3 max-w-[480px] mx-auto">
          <button onClick={() => navigate("/home")} className="w-10 h-10 rounded-2xl bg-primary-foreground/15 backdrop-blur-sm flex items-center justify-center active:scale-90 transition-transform">
            <ArrowLeft size={20} className="text-primary-foreground" />
          </button>
          <h1 className="text-xl font-extrabold text-primary-foreground">Add Device</h1>
        </div>
      </div>

      <div className="px-5 -mt-5 max-w-[480px] mx-auto space-y-4">
        <div className="glass-card-elevated text-center py-8 space-y-3 animate-fade-in-up">
          <div className="w-20 h-20 rounded-[1.5rem] bg-gradient-to-br from-primary/10 to-accent/10 flex items-center justify-center mx-auto animate-float">
            <Cpu size={36} className="text-primary" />
          </div>
          <p className="font-extrabold text-foreground text-xl">Link ESP32 Device</p>
          <p className="text-xs text-muted-foreground px-6">
            Enter the unique Pond ID from your ESP32 device to link it to your account
          </p>
        </div>

        {success ? (
          <div className="glass-card-elevated text-center py-12 space-y-4 animate-bounce-in">
            <div className="w-20 h-20 rounded-full bg-success/15 flex items-center justify-center mx-auto">
              <CheckCircle size={44} className="text-success" />
            </div>
            <p className="font-extrabold text-success text-xl">Device Linked!</p>
            <p className="text-sm text-muted-foreground">Redirecting to dashboard...</p>
          </div>
        ) : (
          <form onSubmit={handleLink} className="space-y-4 animate-fade-in-up" style={{ animationDelay: "0.1s" }}>
            {error && (
              <p className="text-destructive text-sm text-center bg-destructive/10 rounded-2xl p-3 animate-fade-in-up border border-destructive/20">
                {error}
              </p>
            )}

            <div>
              <label className="text-xs font-bold text-muted-foreground mb-1.5 block">Pond ID from ESP32 *</label>
              <input
                type="text"
                placeholder="e.g. POND_ML4ZUZGN_EOE4"
                value={pondId}
                onChange={(e) => setPondId(e.target.value)}
                className="pond-input font-mono"
                required
              />
            </div>

            <div>
              <label className="text-xs font-bold text-muted-foreground mb-1.5 block">Pond Name *</label>
              <input type="text" placeholder="e.g. Main Pond" value={pondName} onChange={(e) => setPondName(e.target.value)} className="pond-input" required />
            </div>

            <div>
              <label className="text-xs font-bold text-muted-foreground mb-1.5 block">Device IP Address *</label>
              <input type="text" placeholder="e.g. 192.168.1.101" value={deviceIP} onChange={(e) => setDeviceIP(e.target.value)} className="pond-input" required />
            </div>

            <div>
              <label className="text-xs font-bold text-muted-foreground mb-1.5 block">Location (Optional)</label>
              <input type="text" placeholder="e.g. Farm Area A" value={location} onChange={(e) => setLocation(e.target.value)} className="pond-input" />
            </div>

            <button type="submit" disabled={loading} className="pond-btn-primary flex items-center justify-center gap-2">
              {loading ? (
                <div className="w-5 h-5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
              ) : (
                <>
                  <Wifi size={18} /> Link Device
                </>
              )}
            </button>
          </form>
        )}

        <div className="bg-gradient-to-r from-primary to-primary-light rounded-2xl p-5 text-primary-foreground animate-fade-in-up" style={{ animationDelay: "0.2s", boxShadow: "var(--glow-primary)" }}>
          <p className="font-extrabold mb-1">Where to find Pond ID?</p>
          <p className="text-sm opacity-90">
            Your ESP32 generates a unique Pond ID on first boot. Check the serial monitor output or the device label.
          </p>
        </div>
      </div>

      <BottomNav />
    </div>
  );
};

export default AddDevice;
