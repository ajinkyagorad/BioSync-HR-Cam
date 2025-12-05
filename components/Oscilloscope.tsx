import React, { useRef, useEffect } from 'react';

interface OscilloscopeProps {
  data: number[];
  color: string;
  height?: number;
  label: string;
}

const Oscilloscope: React.FC<OscilloscopeProps> = ({ data, color, height = 60, label }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Handle High DPI
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;

    // Clear
    ctx.clearRect(0, 0, w, h);

    // Draw Grid
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h/2);
    ctx.lineTo(w, h/2);
    ctx.stroke();

    if (data.length === 0) return;

    // Auto Scale
    let min = Infinity;
    let max = -Infinity;
    for (let v of data) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
    const range = max - min || 1;
    const padding = range * 0.1; // 10% padding

    // Draw Signal
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';

    const step = w / (data.length - 1);

    data.forEach((val, i) => {
      const x = i * step;
      // Normalize to 0-1 then flip for Y (0 is top)
      const normalized = (val - (min - padding)) / (range + 2 * padding);
      const y = h - (normalized * h);
      
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });

    ctx.stroke();

    // Draw Label
    ctx.fillStyle = color;
    ctx.font = '10px "Share Tech Mono"';
    ctx.fillText(label, 4, 12);

  }, [data, color, height, label]);

  return (
    <div className="w-full bg-slate-900/80 border border-slate-700/50 rounded overflow-hidden backdrop-blur-sm mb-1">
      <canvas 
        ref={canvasRef} 
        style={{ width: '100%', height: `${height}px` }} 
      />
    </div>
  );
};

export default Oscilloscope;