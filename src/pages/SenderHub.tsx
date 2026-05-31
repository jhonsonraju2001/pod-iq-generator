import React, { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { iotRepo } from '@/lib/iotRepository';
import { Sender } from '@/types/iot';
import SenderCard from '@/components/SenderCard';
import BottomNav from '@/components/BottomNav';
import { Button } from '@/components/ui/button';
import { Plus, Wifi } from 'lucide-react';
import { toast } from 'sonner';

const SenderHub = () => {
  const { user } = useAuth();
  const [senders, setSenders] = useState<Sender[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    
    const unsubscribe = iotRepo.listenToUserSenders(user.uid, (data) => {
      setSenders(data);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  const handleCreateHub = async () => {
    if (!user) return;
    
    const newId = `sender_${Date.now()}`;
    const newSender: Sender = {
      id: newId,
      info: {
        pondName: "New Pond Hub",
        location: "Main Area",
        createdAt: Date.now(),
        ownerUID: user.uid
      },
      receivers: {}
    };

    try {
      await iotRepo.createSender(newSender);
      toast.success("Sender Hub Created");
    } catch (error) {
      toast.error("Failed to create Sender Hub");
      console.error(error);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 pb-20">
      <div className="bg-slate-900 border-b border-slate-800 p-6 pt-12">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-bold text-white tracking-tight">Pond IQ Network</h1>
            <p className="text-slate-400 mt-1 flex items-center gap-2">
              <Wifi className="w-4 h-4 text-emerald-400" />
              {senders.length} Active Hubs
            </p>
          </div>
          <Button 
            onClick={handleCreateHub}
            className="bg-sky-500 hover:bg-sky-600 text-white shadow-lg shadow-sky-500/20"
          >
            <Plus className="w-5 h-5 mr-2" />
            Add Hub
          </Button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {loading ? (
          <div className="flex justify-center p-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-sky-500"></div>
          </div>
        ) : senders.length === 0 ? (
          <div className="text-center p-12 bg-slate-900/50 rounded-2xl border border-slate-800 border-dashed">
            <Server className="w-12 h-12 text-slate-600 mx-auto mb-4" />
            <h3 className="text-xl font-medium text-white mb-2">No Hubs Found</h3>
            <p className="text-slate-400 mb-6">Create a new sender hub to start connecting your devices.</p>
            <Button variant="outline" onClick={handleCreateHub} className="border-sky-500 text-sky-400 hover:bg-sky-500/10">
              Create Hub
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {senders.map(sender => (
              <SenderCard key={sender.id} sender={sender} />
            ))}
          </div>
        )}
      </div>

      <BottomNav />
    </div>
  );
};

// Assuming Server icon wasn't imported above, need to fix that
import { Server } from 'lucide-react';

export default SenderHub;
