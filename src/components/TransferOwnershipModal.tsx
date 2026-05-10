import { useState } from "react";
import { ref, set, get } from "firebase/database";
import { db } from "@/lib/firebase";
import { UserCheck, AlertTriangle } from "lucide-react";

interface TransferOwnershipModalProps {
  open: boolean;
  onClose: () => void;
  pondId: string;
  pondName: string;
}

const TransferOwnershipModal = ({ open, onClose, pondId, pondName }: TransferOwnershipModalProps) => {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleTransfer = async () => {
    if (!email.trim()) { setError("Please enter an email address."); return; }
    setError("");
    setLoading(true);

    try {
      const usersRef = ref(db, "/users");
      const snapshot = await get(usersRef);
      
      if (!snapshot.exists()) {
        setError("No users found in the system.");
        setLoading(false);
        return;
      }

      let newOwnerUID: string | null = null;
      snapshot.forEach((child) => {
        const userData = child.val();
        if (userData.email?.toLowerCase() === email.toLowerCase()) {
          newOwnerUID = child.key;
        }
      });

      if (!newOwnerUID) {
        setError("No user found with this email address.");
        setLoading(false);
        return;
      }

      await set(ref(db, `/ponds/${pondId}/ownerUID`), newOwnerUID);
      setSuccess(true);
      setTimeout(() => { onClose(); setSuccess(false); setEmail(""); }, 1500);
    } catch (err) {
      setError("Transfer failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 backdrop-blur-md" onClick={onClose}>
      <div className="glass-card-elevated w-[90%] max-w-[400px] p-6 space-y-4 animate-bounce-in" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center">
            <UserCheck size={24} className="text-primary" />
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-foreground">Transfer Ownership</h3>
            <p className="text-[11px] text-muted-foreground">You will lose access to this device</p>
          </div>
        </div>

        <div className="bg-warning/10 border border-warning/20 rounded-2xl p-3 flex items-start gap-2">
          <AlertTriangle size={16} className="text-warning shrink-0 mt-0.5" />
          <p className="text-xs text-warning">Transfer <strong>{pondName}</strong> to another user. This action is immediate.</p>
        </div>
        
        {success ? (
          <div className="text-center py-6">
            <p className="text-success font-extrabold text-lg">✅ Ownership transferred!</p>
          </div>
        ) : (
          <>
            {error && <p className="text-destructive text-sm bg-destructive/10 rounded-2xl p-3 border border-destructive/20">{error}</p>}
            <div>
              <label className="text-xs font-bold text-muted-foreground mb-1.5 block">New owner's email</label>
              <input
                type="email"
                placeholder="user@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pond-input"
              />
            </div>
            <div className="flex gap-3">
              <button onClick={onClose} className="flex-1 pond-btn bg-secondary text-foreground">Cancel</button>
              <button onClick={handleTransfer} disabled={loading} className="flex-1 pond-btn-primary">
                {loading ? (
                  <div className="w-5 h-5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mx-auto" />
                ) : "Transfer"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default TransferOwnershipModal;
