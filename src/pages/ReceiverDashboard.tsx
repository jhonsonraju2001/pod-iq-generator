import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { iotRepo } from '@/lib/iotRepository';
import { Sender, Receiver, ReceiverType } from '@/types/iot';
import { isDeviceOnline, getServerTime } from '@/lib/pondConnectivity';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { ArrowLeft, Link as LinkIcon, Settings2, Zap, ChevronLeft, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';

const ReceiverDashboard = () => {
  const { senderId } = useParams<{ senderId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [sender, setSender] = useState<Sender | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [receiverToDelete, setReceiverToDelete] = useState<Receiver | null>(null);
  const [now, setNow] = useState(getServerTime());
  
  useEffect(() => {
    const interval = setInterval(() => setNow(getServerTime()), 5000);
    return () => clearInterval(interval);
  }, []);
  
  useEffect(() => {
    if (!senderId || !user) return;

    let unsubSender: () => void = () => {};

    // Use a real-time listener for the sender to get instant feedback
    const setupRealtimeListener = async () => {
      // Auto-initialize if it doesn't exist yet
      const initialData = await iotRepo.getSender(senderId);
      if (!initialData) {
        const newSender: Sender = {
          id: senderId,
          info: {
            ownerUID: user.uid,
            pondName: "Sender Hub",
            location: "Main Area",
            createdAt: Date.now()
          },
          receivers: {}
        };
        await iotRepo.createSender(newSender);
      }
      
      // Now listen in real-time
      const { ref, onValue } = await import('firebase/database');
      const { db } = await import('@/lib/firebase');
      const senderRef = ref(db, `ponds/${senderId}`);
      
      const unsubscribe = onValue(senderRef, (snapshot) => {
        const data = snapshot.val();
        if (data) {
          setSender({ ...data, id: senderId });
          setIsLoading(false);
        }
      });
      
      unsubSender = () => unsubscribe();
    };

    setupRealtimeListener();

    return () => {
      unsubSender();
    };
  }, [senderId, user]);

  if (isLoading || !sender) {
    return (
      <div className="min-h-screen bg-background safe-bottom flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-muted-foreground text-sm font-medium">Loading sender panel...</p>
        </div>
      </div>
    );
  }

  const receiversList = sender.receivers ? Object.values(sender.receivers) : [];
  
  const groups: Record<ReceiverType, Receiver[]> = {
    aerator: [], motor: [], pump: [], light: [], generator: [], valve: [], relay: []
  };
  
  receiversList.forEach(r => {
    if (r.receiverType && groups[r.receiverType]) groups[r.receiverType].push(r);
  });

  const handleLinkReceiver = () => {
    navigate(`/add-receiver/${senderId}`);
  };

  const toggleState = async (rec: Receiver) => {
    const currentState = rec.relays?.relay_1?.state === true;
    const newState = !currentState;
    await iotRepo.updateReceiverState(senderId!, rec.receiverId, newState);
  };

  const toggleMode = async (rec: Receiver) => {
    const currentMode = rec.relays?.relay_1?.mode || 'MANUAL';
    const newMode = currentMode === 'AUTO' ? 'MANUAL' : 'AUTO';
    await iotRepo.updateReceiverMode(senderId!, rec.receiverId, newMode);
  };

  const handleDeleteReceiver = async () => {
    if (!receiverToDelete || !senderId) return;
    await iotRepo.unlinkReceiver(senderId, receiverToDelete.receiverId);
    toast.success(`Receiver ${receiverToDelete.receiverName} deleted`);
    setReceiverToDelete(null);
  };

  return (
    <div className="min-h-screen bg-background safe-bottom pb-24">
      {/* Header aligned with PondControl light theme */}
      <div className="glass-header px-5 pt-14 pb-8 rounded-b-[2.5rem] sticky top-0 z-50">
        <div className="max-w-[480px] mx-auto relative flex items-center justify-between">
          <button
            onClick={() => navigate(-1)}
            className="w-10 h-10 rounded-2xl bg-primary-foreground/15 backdrop-blur-sm flex items-center justify-center transition-transform active:scale-90"
          >
            <ChevronLeft size={20} className="text-primary-foreground" />
          </button>
          
          <div className="text-center">
            <h1 className="text-xl font-extrabold text-primary-foreground tracking-tight">
              {sender.info?.pondName || "Sender Hub"}
            </h1>
            <p className="text-[10px] text-primary-foreground/70 font-medium tracking-wider uppercase mt-0.5">
              Sender Panel
            </p>
          </div>
          
          <button
            onClick={handleLinkReceiver}
            className="w-10 h-10 rounded-2xl bg-primary-foreground/15 backdrop-blur-sm flex items-center justify-center transition-transform active:scale-90 text-primary-foreground"
          >
            <Plus size={20} />
          </button>
        </div>
      </div>

      <div className="px-5 mt-6 max-w-[480px] mx-auto space-y-6">
        {/* Receiver Cards matching "AeratorControl" style */}
        {Object.entries(groups).map(([type, list]) => {
          if (list.length === 0) return null;
          return (
            <div key={type} className="space-y-4">
              <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider mb-2 px-1 flex items-center gap-1.5">
                <Settings2 size={16} className="text-primary" /> {type}s
              </h3>
              
              <div className="space-y-4">
                {list.map(rec => {
                  const isOnline = isDeviceOnline(rec.lastSeen, now);
                  const powerOn = rec.relays?.relay_1?.state === true;
                  const mode = rec.relays?.relay_1?.mode || 'MANUAL';
                  
                  return (
                    <div key={rec.receiverId} className="glass-card p-4">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-extrabold text-foreground uppercase tracking-wider">{rec.receiverName}</span>
                          <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold shrink-0 ${isOnline ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}>
                            <span className={isOnline ? "status-dot-online" : "status-dot-offline"} style={{ width: 4, height: 4 }} />
                            {isOnline ? "Online" : "Offline"}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="flex bg-secondary/60 rounded-full p-1">
                            <button
                              onClick={() => toggleMode(rec)}
                              className={`px-3 py-1 text-[10px] font-bold rounded-full transition-all ${mode === "AUTO" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground"}`}
                            >
                              AUTO
                            </button>
                            <button
                              onClick={() => toggleMode(rec)}
                              className={`px-3 py-1 text-[10px] font-bold rounded-full transition-all ${mode === "MANUAL" ? "bg-warning text-white shadow-sm" : "text-muted-foreground"}`}
                            >
                              MANUAL
                            </button>
                          </div>
                          <button
                            onClick={() => setReceiverToDelete(rec)}
                            className="w-8 h-8 rounded-full bg-destructive/10 text-destructive flex items-center justify-center transition-transform active:scale-90"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      <div className="glass-card-elevated p-6 space-y-5 transition-all duration-500 animate-fade-in-up">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-xl font-extrabold text-foreground capitalize">{rec.receiverType} Power</p>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {powerOn ? "Currently running" : "Currently stopped"}
                            </p>
                          </div>
                          <div className={`relative w-16 h-16 rounded-[1.2rem] flex items-center justify-center transition-all duration-500 ${
                            powerOn ? "bg-success/15" : "bg-muted/50"
                          }`}>
                            {powerOn && (
                              <div className="absolute inset-0 rounded-[1.2rem] bg-success/10 animate-ping" style={{ animationDuration: "2.5s" }} />
                            )}
                            <Zap size={28} className={`transition-all duration-500 ${powerOn ? "text-success drop-shadow-lg" : "text-muted-foreground"}`} />
                          </div>
                        </div>

                        <button
                          onClick={() => toggleState(rec)}
                          disabled={mode === "AUTO"}
                          className={`w-full h-14 rounded-2xl font-bold text-base text-primary-foreground transition-all duration-300 active:scale-[0.97] flex items-center justify-center gap-2.5 ${
                            powerOn
                              ? "bg-gradient-to-r from-success to-emerald-400"
                              : "bg-gradient-to-r from-destructive to-red-400"
                          } ${mode === "AUTO" ? "opacity-50 cursor-not-allowed" : ""}`}
                          style={{ boxShadow: powerOn ? "var(--glow-success)" : "var(--glow-destructive)" }}
                        >
                          <span className={`w-3 h-3 rounded-full ${powerOn ? "bg-primary-foreground animate-pulse-glow" : "bg-primary-foreground/60"}`} />
                          {powerOn ? "TURN OFF" : "TURN ON"}
                        </button>
                      </div>

                      <div className="mt-3 text-[10px] text-muted-foreground text-center">
                        Mode: <span className={mode === "AUTO" ? "text-primary font-bold" : "text-warning font-bold"}>{mode}</span>
                        <span className="mx-2">•</span>
                        ID: <span className="font-mono">{rec.receiverId}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
        
        {receiversList.length === 0 && (
          <div className="glass-card-elevated text-center py-12 px-4 border border-dashed border-primary/30">
            <Settings2 className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-50" />
            <p className="font-extrabold text-foreground text-lg">No Receivers Linked</p>
            <p className="text-sm text-muted-foreground mt-2 mb-6">Link a receiver device to this Sender Hub to get started.</p>
            <button
              onClick={handleLinkReceiver}
              className="pond-btn-primary max-w-[200px] mx-auto flex items-center justify-center gap-2"
            >
              <Plus size={18} /> Link Receiver
            </button>
          </div>
        )}
      </div>

      {receiverToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 backdrop-blur-sm px-5" onClick={() => setReceiverToDelete(null)}>
          <div className="w-full max-w-sm bg-card rounded-[2rem] p-6 space-y-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-xl font-extrabold text-foreground text-center">Delete Receiver?</h3>
            <p className="text-sm text-muted-foreground text-center">
              Are you sure you want to delete <span className="font-bold text-foreground">{receiverToDelete.receiverName}</span>? This action cannot be undone.
            </p>
            <div className="flex gap-3 pt-4">
              <button 
                onClick={() => setReceiverToDelete(null)} 
                className="flex-1 pond-btn bg-secondary text-foreground"
              >
                Ignore
              </button>
              <button 
                onClick={handleDeleteReceiver} 
                className="flex-1 pond-btn bg-destructive text-destructive-foreground"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ReceiverDashboard;
