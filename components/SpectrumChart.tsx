import React from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { SpectrumData } from '../utils/signalProcessing';

interface SpectrumChartProps {
  data: SpectrumData[];
}

const SpectrumChart: React.FC<SpectrumChartProps> = ({ data }) => {
  // Filter for display range: 30 BPM (0.5Hz) to 180 BPM (3.0Hz)
  const displayData = data
    .filter(d => d.frequency >= 0.5 && d.frequency <= 3.0)
    .map(d => ({
      bpm: Math.round(d.frequency * 60),
      magnitude: d.magnitude
    }));

  return (
    <div className="w-full h-48 mt-4 bg-slate-900/50 border border-slate-800 rounded p-4 relative overflow-hidden">
      <div className="absolute top-2 left-2 text-xs text-cyan-500 font-bold z-10">FREQUENCY SPECTRUM ANALYSIS</div>
      
      {/* Grid Overlay Effect */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(6,182,212,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(6,182,212,0.05)_1px,transparent_1px)] bg-[size:20px_20px] pointer-events-none"></div>

      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={displayData}>
          <defs>
            <linearGradient id="colorMag" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.6}/>
              <stop offset="95%" stopColor="#06b6d4" stopOpacity={0}/>
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
          <XAxis 
            dataKey="bpm" 
            stroke="#475569" 
            tick={{fontSize: 10, fill: '#94a3b8'}}
            label={{ value: 'BPM', position: 'insideBottomRight', offset: -5, fill: '#64748b', fontSize: 10 }}
          />
          <YAxis hide />
          <Tooltip 
            contentStyle={{ backgroundColor: '#0f172a', borderColor: '#06b6d4', color: '#fff' }}
            itemStyle={{ color: '#22d3ee' }}
            labelStyle={{ color: '#94a3b8' }}
            formatter={(value: number) => [value.toFixed(2), 'Magnitude']}
          />
          <Area 
            type="monotone" 
            dataKey="magnitude" 
            stroke="#22d3ee" 
            fillOpacity={1} 
            fill="url(#colorMag)" 
            animationDuration={300}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

export default SpectrumChart;