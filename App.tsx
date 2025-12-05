import React, { useState } from 'react';
import VideoProcessor from './components/VideoProcessor';
import SpectrumChart from './components/SpectrumChart';
import { SpectrumData } from './utils/signalProcessing';
import { Heart, Activity, Radio, Cpu } from 'lucide-react';

const App: React.FC = () => {
  const [bpm, setBpm] = useState<number>(0);
  const [spectrum, setSpectrum] = useState<SpectrumData[]>([]);

  // Smoothing the BPM display
  const [displayBpm, setDisplayBpm] = useState<number>(0);
  
  const handleBpmUpdate = (newBpm: number) => {
    // Simple exponential smoothing
    // displayBpm = alpha * newBpm + (1 - alpha) * prevBpm
    setBpm(newBpm);
    setDisplayBpm(prev => (prev === 0 ? newBpm : Math.round(prev * 0.7 + newBpm * 0.3)));
  };

  return (
    <div className="min-h-screen bg-slate-950 text-cyan-50 p-4 md:p-8 selection:bg-cyan-500 selection:text-black">
      
      {/* Header */}
      <header className="max-w-6xl mx-auto mb-8 flex flex-col md:flex-row justify-between items-start md:items-end border-b border-cyan-900/50 pb-4">
        <div>
           <h1 className="text-4xl md:text-5xl font-black tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-600 mb-2">
             BIOSYNC <span className="text-sm font-normal text-cyan-700 align-top tracking-widest">v2.0</span>
           </h1>
           <p className="text-cyan-800 text-sm font-bold uppercase tracking-widest flex items-center gap-2">
             <Cpu size={14} /> Neural Pulse Interface
           </p>
        </div>
        <div className="mt-4 md:mt-0 flex gap-4 text-xs font-mono text-cyan-600">
           <div className="flex flex-col items-end">
             <span>SYS.STATUS</span>
             <span className="text-green-500 font-bold">ONLINE</span>
           </div>
           <div className="flex flex-col items-end">
             <span>ALG.VERSION</span>
             <span className="text-cyan-400">FFT-LINREG-HYBRID</span>
           </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Main Video Feed */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-black/40 p-1 rounded-lg border border-cyan-900/30 shadow-2xl shadow-cyan-900/20">
            <VideoProcessor 
              onBpmUpdate={handleBpmUpdate} 
              onSpectrumUpdate={setSpectrum} 
            />
          </div>
          
          {/* Instructions */}
          <div className="p-4 bg-cyan-950/20 border-l-2 border-cyan-600 text-sm text-cyan-200/80 font-mono">
             <p className="mb-1"><strong className="text-cyan-400">INSTRUCTIONS:</strong></p>
             <ol className="list-decimal list-inside space-y-1">
               <li>Allow camera access when prompted.</li>
               <li>Ensure your face is well-lit and steady.</li>
               <li>Click on a patch of skin (forehead or cheek) in the video.</li>
               <li>Wait 5-10 seconds for signal stabilization.</li>
             </ol>
          </div>
        </div>

        {/* Stats Panel */}
        <div className="space-y-6">
          
          {/* BPM Display */}
          <div className="relative bg-slate-900 border border-slate-800 p-6 rounded-xl overflow-hidden group">
            <div className="absolute top-0 right-0 p-2 opacity-20 group-hover:opacity-40 transition-opacity">
               <Heart size={100} className="text-pink-600 fill-pink-600/20" />
            </div>
            
            <div className="relative z-10">
               <div className="flex items-center gap-2 text-pink-500 mb-2 font-bold tracking-widest text-xs uppercase">
                  <Activity size={14} className="animate-pulse" />
                  Real-time Heart Rate
               </div>
               <div className="flex items-baseline gap-2">
                 <span className={`text-7xl font-black tracking-tighter ${displayBpm > 0 ? 'text-white' : 'text-slate-700'}`}>
                   {displayBpm > 0 ? displayBpm : '--'}
                 </span>
                 <span className="text-xl text-slate-500 font-bold">BPM</span>
               </div>
               {displayBpm > 0 && (
                 <div className="mt-2 h-1 w-full bg-slate-800 rounded-full overflow-hidden">
                   <div className="h-full bg-pink-500 w-1/2 animate-pulse rounded-full"></div>
                 </div>
               )}
            </div>
          </div>

          {/* Spectrum Analysis */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-1">
            <div className="flex items-center gap-2 px-4 py-2 text-cyan-500 text-xs font-bold border-b border-slate-800 uppercase tracking-widest">
               <Radio size={14} />
               Signal Spectrum
            </div>
            <SpectrumChart data={spectrum} />
            <div className="px-4 py-2 text-[10px] text-slate-500 text-center font-mono">
              Fourier Transform Analysis (0.5Hz - 3.0Hz)
            </div>
          </div>

          {/* System Log */}
          <div className="bg-black border border-slate-800 rounded-xl p-4 font-mono text-xs h-48 overflow-y-auto">
             <div className="text-slate-500 mb-2 border-b border-slate-800 pb-1">SYSTEM LOG</div>
             <div className="space-y-1">
               <div className="text-green-500">>> SYSTEM INITIALIZED</div>
               <div className="text-cyan-600">>> CAMERA_FEED: ACTIVE</div>
               <div className="text-cyan-600">>> PROCESSING_CORE: READY</div>
               {displayBpm > 0 && (
                 <div className="text-pink-400">>> PULSE DETECTED: {displayBpm} BPM</div>
               )}
               {spectrum.length > 0 && (
                 <div className="text-blue-400">>> SPECTRAL_DATA: UPDATING...</div>
               )}
             </div>
          </div>

        </div>
      </main>
    </div>
  );
};

export default App;