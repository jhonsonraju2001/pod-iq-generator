import React from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Server, MapPin, Clock, ChevronRight } from "lucide-react";
import { Sender } from "@/types/iot";
import { useNavigate } from "react-router-dom";

interface SenderCardProps {
  sender: Sender;
}

const SenderCard: React.FC<SenderCardProps> = ({ sender }) => {
  const navigate = useNavigate();
  const { info, receivers } = sender;
  const receiverCount = receivers ? Object.keys(receivers).length : 0;
  
  const isOnline = true; // Status should ideally be fetched from gateway data
  
  return (
    <Card 
      onClick={() => navigate(`/sender/${sender.id}`)}
      className="cursor-pointer overflow-hidden border-0 shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1 bg-gradient-to-br from-slate-800 to-slate-900"
    >
      <CardContent className="p-0">
        <div className={`h-2 w-full ${isOnline ? 'bg-emerald-500' : 'bg-rose-500'}`} />
        <div className="p-5">
          <div className="flex justify-between items-start mb-4">
            <div>
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <Server className="w-5 h-5 text-sky-400" />
                {info.pondName}
              </h3>
              <p className="text-slate-400 text-sm flex items-center gap-1 mt-1">
                <MapPin className="w-3 h-3" /> {info.location}
              </p>
            </div>
            <Badge variant="outline" className={`${isOnline ? 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10' : 'text-rose-400 border-rose-500/30 bg-rose-500/10'}`}>
              {isOnline ? 'Online' : 'Offline'}
            </Badge>
          </div>
          
          <div className="flex items-center justify-between mt-6 pt-4 border-t border-slate-700/50">
            <div className="flex gap-4">
              <div className="text-center">
                <p className="text-2xl font-bold text-white">{receiverCount}</p>
                <p className="text-xs text-slate-400 uppercase tracking-wider">Devices</p>
              </div>
            </div>
            
            <div className="flex flex-col items-end">
              <p className="text-xs text-slate-400 flex items-center gap-1 mb-2">
                <Clock className="w-3 h-3" /> 
                Created: {new Date(info.createdAt || Date.now()).toLocaleDateString()}
              </p>
              <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-sky-400 group-hover:bg-sky-500 group-hover:text-white transition-colors">
                <ChevronRight className="w-5 h-5" />
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default SenderCard;
