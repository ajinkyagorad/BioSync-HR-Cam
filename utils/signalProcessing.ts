export interface SignalData {
  r: number;
  g: number;
  b: number;
  time: number;
}

export interface ProcessedSignal {
  val: number;
  time: number;
}

export interface SpectrumData {
  frequency: number;
  magnitude: number;
}

// Simple Linear Regression: y = mx + b
// Returns [m, b]
export function linearRegression(y: number[], x: number[]): [number, number] {
  const n = y.length;
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;

  for (let i = 0; i < n; i++) {
    sumX += x[i];
    sumY += y[i];
    sumXY += x[i] * y[i];
    sumXX += x[i] * x[i];
  }

  const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;

  return [slope, intercept];
}

// Discrete Fourier Transform (optimized for real-time visualization range)
// We only care about 0.5Hz (30 BPM) to 3.5Hz (210 BPM)
export function computeSpectrum(signal: number[], fps: number): SpectrumData[] {
  const N = signal.length;
  const spectrum: SpectrumData[] = [];
  
  // Hamming window to reduce spectral leakage
  const windowedSignal = signal.map((s, i) => s * (0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (N - 1))));

  const minFreq = 0.5; // 30 BPM
  const maxFreq = 4.0; // 240 BPM (extended slightly)
  const stepFreq = 0.05; // Resolution

  for (let freq = minFreq; freq <= maxFreq; freq += stepFreq) {
    let real = 0;
    let imag = 0;
    for (let t = 0; t < N; t++) {
      const angle = (2 * Math.PI * freq * t) / fps;
      real += windowedSignal[t] * Math.cos(angle);
      imag += windowedSignal[t] * -Math.sin(angle);
    }
    const magnitude = Math.sqrt(real * real + imag * imag);
    spectrum.push({ frequency: freq, magnitude });
  }

  return spectrum;
}

export function analyzeHeartRate(buffer: SignalData[], fps: number = 30): { bpm: number; spectrum: SpectrumData[]; normalizedSignal: ProcessedSignal[] } {
  if (buffer.length < fps * 2) {
    return { bpm: 0, spectrum: [], normalizedSignal: [] };
  }

  // Extract channels
  const r = buffer.map(d => d.r);
  const g = buffer.map(d => d.g);
  const b = buffer.map(d => d.b);

  // Normalize R and B to Green (Reference)
  // Python logic: Normalized_Chan = (Chan - Intercept) / Slope
  const [slopeR, interceptR] = linearRegression(r, g);
  const [slopeB, interceptB] = linearRegression(b, g);

  const normR = r.map(val => (val - interceptR) / slopeR);
  const normB = b.map(val => (val - interceptB) / slopeB);

  // Calculate Difference Signals: Norm - G
  const diffR = normR.map((val, i) => val - g[i]);
  const diffB = normB.map((val, i) => val - g[i]);

  // Combine signals (Average of differences) - Inverting because blood absorption absorbs green
  // Actually, let's just use the sum of differences as the combined pulse signal.
  // The logic is: Norm_R - G removes the common motion/light noise present in G, leaving the color change.
  const combinedSignal = diffR.map((val, i) => val + diffB[i]);

  // Detrend (remove DC offset)
  const mean = combinedSignal.reduce((a, b) => a + b, 0) / combinedSignal.length;
  const detrended = combinedSignal.map(s => s - mean);

  // Compute Spectrum
  const spectrum = computeSpectrum(detrended, fps);

  // Find Peak
  let maxMag = 0;
  let peakFreq = 0;

  // Filter out noise at very low freq if any
  spectrum.forEach(point => {
    if (point.frequency > 0.75 && point.frequency < 3.0) { // 45 to 180 BPM
      if (point.magnitude > maxMag) {
        maxMag = point.magnitude;
        peakFreq = point.frequency;
      }
    }
  });

  // Convert to chart friendly format
  const normalizedSignal = detrended.map((val, i) => ({
    val: val,
    time: buffer[i].time
  }));

  return {
    bpm: peakFreq * 60,
    spectrum,
    normalizedSignal
  };
}