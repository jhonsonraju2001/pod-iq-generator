import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { ArrowLeft, Cpu, CheckCircle, Link as LinkIcon } from "lucide-react";
import BottomNav from "@/components/BottomNav";
import { iotRepo } from "@/lib/iotRepository";
import { Receiver, ReceiverType } from "@/types/iot";

const AddReceiver = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { senderId } = useParams<{ senderId: string }>();
  
  const [receiverId, setReceiverId] = useState("");
  const [receiverName, setReceiverName] = useState("");
  const [deviceIP, setDeviceIP] = useState("");
  const [receiverType, setReceiverType] = useState<ReceiverType>("aerator");
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !senderId) return;
    setError("");

    if (!receiverId.trim() || !receiverName.trim()) {
      setError("Receiver ID and Name are required.");
      return;
    }

    setLoading(true);
    try {
      const newReceiver: Receiver = {
        receiverId: receiverId.trim(),
        receiverName: receiverName.trim(),
        receiverType: receiverType,
        online: false, // Default state before it connects
        lastSeen: Date.now(),
        loraRSSI: 0,
        ipAddress: deviceIP.trim() || '0.0.0.0',
        relays: {
          relay_1: {
            state: false,
            mode: 'MANUAL'
          }
        }
      };
      
      await iotRepo.linkReceiver(senderId, newReceiver);

      setSuccess(true);
      setTimeout(() => navigate(`/sender/${senderId}`), 1500);
    } catch (err) {
      setError("Failed to link receiver. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background safe-bottom">
      <div className="glass-header px-5 pt-12 pb-8 rounded-b-[2.5rem]">
        <div className="relative z-10 flex items-center gap-3 max-w-[480px] mx-auto">
          <button onClick={() => navigate(-1)} className="w-10 h-10 rounded-2xl bg-primary-foreground/15 backdrop-blur-sm flex items-center justify-center active:scale-90 transition-transform">
            <ArrowLeft size={20} className="text-primary-foreground" />
          </button>
          <h1 className="text-xl font-extrabold text-primary-foreground">Add Receiver</h1>
        </div>
      </div>

      <div className="px-5 -mt-5 max-w-[480px] mx-auto space-y-4">
        <div className="glass-card-elevated text-center py-8 space-y-3 animate-fade-in-up">
          <div className="w-20 h-20 rounded-[1.5rem] bg-gradient-to-br from-primary/10 to-accent/10 flex items-center justify-center mx-auto animate-float">
            <Cpu size={36} className="text-primary" />
          </div>
          <p className="font-extrabold text-foreground text-xl">Link Receiver Device</p>
          <p className="text-xs text-muted-foreground px-6">
            Enter the details of the new ESP32 receiver to link it to this Sender Hub
          </p>
        </div>

        {success ? (
          <div className="glass-card-elevated text-center py-12 space-y-4 animate-bounce-in">
            <div className="w-20 h-20 rounded-full bg-success/15 flex items-center justify-center mx-auto">
              <CheckCircle size={44} className="text-success" />
            </div>
            <p className="font-extrabold text-success text-xl">Receiver Linked!</p>
            <p className="text-sm text-muted-foreground">Redirecting to Sender Panel...</p>
          </div>
        ) : (
          <form onSubmit={handleLink} className="space-y-4 animate-fade-in-up" style={{ animationDelay: "0.1s" }}>
            {error && (
              <p className="text-destructive text-sm text-center bg-destructive/10 rounded-2xl p-3 animate-fade-in-up border border-destructive/20">
                {error}
              </p>
            )}

            <div>
              <label className="text-xs font-bold text-muted-foreground mb-1.5 block">Receiver ID from ESP32 *</label>
              <input
                type="text"
                placeholder="e.g. REC_948A7B"
                value={receiverId}
                onChange={(e) => setReceiverId(e.target.value)}
                className="pond-input font-mono"
                required
              />
            </div>

            <div>
              <label className="text-xs font-bold text-muted-foreground mb-1.5 block">Receiver Name *</label>
              <input type="text" placeholder="e.g. Aerator 01" value={receiverName} onChange={(e) => setReceiverName(e.target.value)} className="pond-input" required />
            </div>

            <div>
              <label className="text-xs font-bold text-muted-foreground mb-1.5 block">Device Type *</label>
              <select 
                value={receiverType} 
                onChange={(e) => setReceiverType(e.target.value as ReceiverType)} 
                className="pond-input"
              >
                <option value="aerator">Aerator</option>
                <option value="motor">Motor</option>
                <option value="pump">Pump</option>
                <option value="light">Light</option>
                <option value="generator">Generator</option>
                <option value="valve">Valve</option>
                <option value="relay">Generic Relay</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-muted-foreground mb-1.5 block">Device IP Address (Optional)</label>
              <input type="text" placeholder="e.g. 192.168.1.101" value={deviceIP} onChange={(e) => setDeviceIP(e.target.value)} className="pond-input" />
            </div>

            <button type="submit" disabled={loading} className="pond-btn-primary flex items-center justify-center gap-2 mt-4">
              {loading ? (
                <div className="w-5 h-5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
              ) : (
                <>
                  <LinkIcon size={18} /> Link Receiver
                </>
              )}
            </button>
          </form>
        )}

        <div className="bg-gradient-to-r from-primary to-primary-light rounded-2xl p-5 text-primary-foreground animate-fade-in-up" style={{ animationDelay: "0.2s", boxShadow: "var(--glow-primary)" }}>
          <p className="font-extrabold mb-1">Where to find Receiver ID?</p>
          <p className="text-sm opacity-90">
            Check the physical label on your receiver box or look at the ESP32 serial output.
          </p>
        </div>
      </div>

      <BottomNav />
    </div>
  );
};

export default AddReceiver;
