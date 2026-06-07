import { useEffect, useState, useMemo } from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, ResponsiveContainer, ReferenceLine } from "recharts";
import { Activity } from "lucide-react";
import { ref, onValue } from "firebase/database";
import { db } from "@/lib/firebase";
import { usePondMonitor } from "@/contexts/PondMonitorContext";

interface SensorData {
  R?: { voltageRMS: number };
  Y?: { voltageRMS: number };
  B?: { voltageRMS: number };
}

interface PhaseGraphCardProps {
  pondId: string;
}

const PhaseGraphCard = ({ pondId }: PhaseGraphCardProps) => {
  const { pondStates } = usePondMonitor();
  const pondState = pondStates[pondId];
  const isOnline = pondState?.status === "online";

  const [sensorData, setSensorData] = useState<SensorData | null>(null);

  useEffect(() => {
    if (!pondId || !isOnline) return;
    const sensorRef = ref(db, `ponds/${pondId}/gateway/sensor`);
    const unsub = onValue(sensorRef, (snap) => {
      setSensorData(snap.val() as SensorData);
    });
    return () => unsub();
  }, [pondId, isOnline]);

  const chartData = useMemo(() => {
    // Peak voltage is RMS * sqrt(2)
    const vR = isOnline && sensorData?.R?.voltageRMS ? sensorData.R.voltageRMS : 0;
    const vY = isOnline && sensorData?.Y?.voltageRMS ? sensorData.Y.voltageRMS : 0;
    const vB = isOnline && sensorData?.B?.voltageRMS ? sensorData.B.voltageRMS : 0;

    const peakR = vR * 1.414;
    const peakY = vY * 1.414;
    const peakB = vB * 1.414;

    const data = [];
    for (let angle = 0; angle <= 420; angle += 5) {
      const rad = angle * (Math.PI / 180);
      const rad120 = 120 * (Math.PI / 180);
      const rad240 = 240 * (Math.PI / 180);

      data.push({
        angle: angle,
        R: peakR * Math.sin(rad),
        Y: peakY * Math.sin(rad - rad120),
        B: peakB * Math.sin(rad - rad240),
      });
    }
    return data;
  }, [sensorData, isOnline]);

  return (
    <div className="glass-card p-4 animate-fade-in-up">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <Activity size={20} className="text-primary" />
          </div>
          <div>
            <p className="font-bold text-foreground text-sm">3-Phase Waveform</p>
            <p className="text-[10px] text-muted-foreground">Real-time 120° Phase Shift Visualization</p>
          </div>
        </div>
      </div>

      {/* Pure white background container for the chart */}
      <div className="h-[220px] w-full mt-2 relative bg-white rounded-xl p-2 border border-border/50 shadow-sm overflow-hidden">
        {!isOnline && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white/70 backdrop-blur-[2px]">
            <span className="text-xs font-bold text-gray-500">SYSTEM OFFLINE</span>
            <span className="text-[10px] text-gray-400">Waveform unavailable</span>
          </div>
        )}
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 15, right: 15, left: -25, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={true} horizontal={false} stroke="#e5e7eb" />
            
            <ReferenceLine y={0} stroke="#9ca3af" strokeWidth={1.5} />

            <XAxis 
              dataKey="angle" 
              type="number"
              domain={[0, 420]}
              ticks={[0, 60, 120, 180, 240, 300, 360, 420]}
              tickFormatter={(val) => `${val}°`}
              axisLine={{ stroke: '#9ca3af' }} 
              tickLine={false} 
              tick={{ fontSize: 10, fill: '#6b7280', fontWeight: 600 }} 
              dy={5}
            />
            <YAxis 
              axisLine={{ stroke: '#9ca3af' }} 
              tickLine={false} 
              tick={{ fontSize: 10, fill: '#6b7280', fontWeight: 600 }}
              domain={[-350, 350]}
              ticks={[-311, 0, 311]}
              tickFormatter={(val) => val === 0 ? "0V" : `${val > 0 ? '+' : ''}${Math.round(val)}V`}
              dx={-5}
            />
            
            <Line 
              type="monotone" 
              dataKey="R" 
              stroke="#ef4444" 
              strokeWidth={2.5} 
              dot={false} 
              isAnimationActive={false}
            />
            <Line 
              type="monotone" 
              dataKey="Y" 
              stroke="#eab308" 
              strokeWidth={2.5} 
              dot={false} 
              isAnimationActive={false}
            />
            <Line 
              type="monotone" 
              dataKey="B" 
              stroke="#3b82f6" 
              strokeWidth={2.5} 
              dot={false} 
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default PhaseGraphCard;
