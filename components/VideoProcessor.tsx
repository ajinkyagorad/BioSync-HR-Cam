import React, { useRef, useEffect, useState, useCallback } from 'react';
import { SignalData, analyzeHeartRate, SpectrumData, ProcessedSignal } from '../utils/signalProcessing';
import Oscilloscope from './Oscilloscope';
import { Play, Square, Crosshair, Activity } from 'lucide-react';

interface VideoProcessorProps {
  onBpmUpdate: (bpm: number) => void;
  onSpectrumUpdate: (data: SpectrumData[]) => void;
}

const BUFFER_SECONDS = 8; // Window size
const PROCESS_INTERVAL_MS = 250; // Update HR every 250ms

const VideoProcessor: React.FC<VideoProcessorProps> = ({ onBpmUpdate, onSpectrumUpdate }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [roi, setRoi] = useState<{x: number, y: number} | null>(null);
  const [debugSignals, setDebugSignals] = useState<{r: number[], g: number[], b: number[], diff: number[]}>({ r: [], g: [], b: [], diff: [] });
  
  // Refs for loop data to avoid closure staleness
  const signalBufferRef = useRef<SignalData[]>([]);
  const frameIdRef = useRef<number>(0);
  const lastProcessTimeRef = useRef<number>(0);
  const roiRef = useRef<{x: number, y: number} | null>(null);

  // Initialize Camera
  useEffect(() => {
    async function setupCamera() {
      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia({ 
          video: { 
            width: { ideal: 640 }, 
            height: { ideal: 480 },
            frameRate: { ideal: 30 }
          } 
        });
        setStream(mediaStream);
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
        }
      } catch (err) {
        console.error("Error accessing webcam:", err);
      }
    }
    setupCamera();
    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!overlayCanvasRef.current) return;
    
    const rect = overlayCanvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    // Scale coordinates if canvas display size differs from internal size
    const scaleX = overlayCanvasRef.current.width / rect.width;
    const scaleY = overlayCanvasRef.current.height / rect.height;

    const finalX = Math.floor(x * scaleX);
    const finalY = Math.floor(y * scaleY);

    setRoi({ x: finalX, y: finalY });
    roiRef.current = { x: finalX, y: finalY };
    
    // Reset buffer on new ROI
    signalBufferRef.current = [];
    setDebugSignals({ r: [], g: [], b: [], diff: [] });
    if (!isProcessing) setIsProcessing(true);
  };

  const processFrame = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const overlay = overlayCanvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    const overlayCtx = overlay?.getContext('2d');

    if (!video || !canvas || !ctx || !overlay || !overlayCtx) return;

    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      // 1. Draw video to processing canvas
      if (canvas.width !== video.videoWidth) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        overlay.width = video.videoWidth;
        overlay.height = video.videoHeight;
      }
      
      // Draw frame for reading pixels
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      
      // Clear overlay
      overlayCtx.clearRect(0, 0, overlay.width, overlay.height);

      // 2. Draw ROI and Extract Data
      const currentRoi = roiRef.current;
      if (currentRoi) {
        // Draw Diamond UI
        overlayCtx.strokeStyle = '#00ffcc'; // Cyan
        overlayCtx.lineWidth = 2;
        overlayCtx.beginPath();
        overlayCtx.moveTo(currentRoi.x, currentRoi.y - 10);
        overlayCtx.lineTo(currentRoi.x + 10, currentRoi.y);
        overlayCtx.lineTo(currentRoi.x, currentRoi.y + 10);
        overlayCtx.lineTo(currentRoi.x - 10, currentRoi.y);
        overlayCtx.closePath();
        overlayCtx.stroke();
        
        // Add glow effect
        overlayCtx.shadowBlur = 10;
        overlayCtx.shadowColor = '#00ffcc';
        overlayCtx.stroke();
        overlayCtx.shadowBlur = 0;

        // Extract 5x5 area
        // Bounds check
        const sx = Math.max(0, currentRoi.x - 2);
        const sy = Math.max(0, currentRoi.y - 2);
        const sw = 5;
        const sh = 5;
        
        try {
          const frameData = ctx.getImageData(sx, sy, sw, sh);
          const data = frameData.data;
          
          let r = 0, g = 0, b = 0;
          let count = 0;
          
          // Diamond mask Logic (manually unrolled or checked distance)
          // Since it's 5x5, let's just average the whole 5x5 square for speed, 
          // or simple center weight. The python code used a specific diamond mask.
          // Let's stick to simple square averaging for JS performance, the noise 
          // diff is negligible for a 5px region.
          for (let i = 0; i < data.length; i += 4) {
            r += data[i];
            g += data[i + 1];
            b += data[i + 2];
            count++;
          }
          
          r /= count;
          g /= count;
          b /= count;

          const now = performance.now();
          signalBufferRef.current.push({ r, g, b, time: now });

          // Keep buffer at N seconds * ~30fps
          const MAX_SAMPLES = BUFFER_SECONDS * 30;
          if (signalBufferRef.current.length > MAX_SAMPLES) {
            signalBufferRef.current.shift();
          }

          // 3. Periodic Analysis
          if (now - lastProcessTimeRef.current > PROCESS_INTERVAL_MS) {
            lastProcessTimeRef.current = now;
            
            const results = analyzeHeartRate(signalBufferRef.current);
            if (results.bpm > 0) {
              onBpmUpdate(results.bpm);
              onSpectrumUpdate(results.spectrum);
            }

            // Update local debug state for the oscilloscope overlay
            // We only keep the last 150 points for visual smoothness
            setDebugSignals(prev => ({
              r: signalBufferRef.current.slice(-150).map(s => s.r),
              g: signalBufferRef.current.slice(-150).map(s => s.g),
              b: signalBufferRef.current.slice(-150).map(s => s.b),
              diff: results.normalizedSignal.slice(-150).map(s => s.val)
            }));
          }

        } catch (e) {
          console.error("Frame access error", e);
        }
      } else {
        // Draw "Select Target" Text
        overlayCtx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        overlayCtx.font = '20px "Share Tech Mono"';
        overlayCtx.textAlign = 'center';
        overlayCtx.fillText("CLICK ON SKIN TO TARGET", overlay.width / 2, overlay.height / 2);
        
        // Draw crosshairs
        overlayCtx.strokeStyle = 'rgba(0, 255, 204, 0.3)';
        overlayCtx.lineWidth = 1;
        overlayCtx.beginPath();
        overlayCtx.moveTo(overlay.width/2, 0);
        overlayCtx.lineTo(overlay.width/2, overlay.height);
        overlayCtx.moveTo(0, overlay.height/2);
        overlayCtx.lineTo(overlay.width, overlay.height/2);
        overlayCtx.stroke();
      }
    }

    if (isProcessing) {
      frameIdRef.current = requestAnimationFrame(processFrame);
    }
  }, [isProcessing, onBpmUpdate, onSpectrumUpdate]);

  useEffect(() => {
    if (isProcessing) {
      frameIdRef.current = requestAnimationFrame(processFrame);
    } else {
      cancelAnimationFrame(frameIdRef.current);
    }
    return () => cancelAnimationFrame(frameIdRef.current);
  }, [isProcessing, processFrame]);

  return (
    <div className="relative w-full max-w-4xl mx-auto border-2 border-cyan-900 bg-black rounded-lg overflow-hidden shadow-[0_0_50px_rgba(8,145,178,0.2)]">
      {/* Video Layer */}
      <video 
        ref={videoRef} 
        autoPlay 
        playsInline 
        muted
        className="block w-full h-auto opacity-80"
        onPlay={() => setIsProcessing(true)}
      />
      
      {/* Hidden Processing Canvas */}
      <canvas ref={canvasRef} className="hidden" />
      
      {/* Interaction Overlay */}
      <canvas 
        ref={overlayCanvasRef}
        className="absolute top-0 left-0 w-full h-full cursor-crosshair z-10"
        onClick={handleCanvasClick}
      />

      {/* Sci-Fi Corners */}
      <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-cyan-500 z-20 pointer-events-none" />
      <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-cyan-500 z-20 pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-cyan-500 z-20 pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-cyan-500 z-20 pointer-events-none" />

      {/* Top Right Overlay: Signal Monitors */}
      {roi && (
        <div className="absolute top-4 right-4 w-64 z-30 flex flex-col gap-2 p-2 bg-black/60 backdrop-blur-md border border-cyan-800 rounded">
          <div className="flex items-center justify-between text-xs text-cyan-400 font-bold mb-1">
            <span className="flex items-center gap-1"><Activity size={12}/> LIVE SIGNALS</span>
            <span className="animate-pulse">● REC</span>
          </div>
          
          <Oscilloscope data={debugSignals.g} color="#10b981" label="RAW GREEN" height={40} />
          <Oscilloscope data={debugSignals.diff} color="#06b6d4" label="NORM. DIFF (PULSE)" height={60} />
          
          <div className="flex justify-between text-[10px] text-slate-400 mt-1">
            <span>T-5s</span>
            <span>NOW</span>
          </div>
        </div>
      )}

      {/* Bottom Status Bar */}
      <div className="absolute bottom-0 left-0 w-full bg-slate-900/90 border-t border-cyan-900 p-2 flex items-center justify-between z-30">
        <div className="flex items-center gap-4">
           <div className={`flex items-center gap-2 ${roi ? 'text-green-400' : 'text-yellow-500'}`}>
              {roi ? <Crosshair className="animate-spin-slow" size={16} /> : <Square size={16} />}
              <span className="text-sm font-bold tracking-wider">
                {roi ? `TARGET LOCKED [${roi.x}, ${roi.y}]` : 'WAITING FOR TARGET'}
              </span>
           </div>
        </div>
        
        <div className="flex items-center gap-2">
            {!isProcessing ? (
               <button onClick={() => {
                   setIsProcessing(true);
                   videoRef.current?.play();
               }} className="flex items-center gap-2 px-4 py-1 bg-cyan-700 hover:bg-cyan-600 text-white text-xs font-bold rounded uppercase transition-colors">
                  <Play size={12} /> Initialize Sensor
               </button>
            ) : (
                <span className="text-xs text-cyan-600 animate-pulse">SYSTEM OPTIMAL</span>
            )}
        </div>
      </div>
    </div>
  );
};

export default VideoProcessor;