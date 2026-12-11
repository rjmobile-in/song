import React, { useEffect, useRef } from 'react';

interface VisualizerDiscProps {
  isPlaying: boolean;
  analyserRef: React.MutableRefObject<AnalyserNode | null>;
  size?: 'md' | 'lg';
}

export const VisualizerDisc: React.FC<VisualizerDiscProps> = ({
  isPlaying,
  analyserRef,
  size = 'md',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    const barCount = 36;
    const dataArray = new Uint8Array(64);
    const smoothed = new Float32Array(barCount);

    const draw = (time: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const analyser = analyserRef.current;
      let hasLiveFreq = false;
      if (analyser && isPlaying) {
        analyser.getByteFrequencyData(dataArray);
        for (let i = 0; i < 24; i++) {
          if (dataArray[i] > 2) {
            hasLiveFreq = true;
            break;
          }
        }
      }

      const gap = 4;
      const barWidth = Math.max(3, (w - gap * (barCount - 1)) / barCount);
      const startX = (w - (barWidth * barCount + gap * (barCount - 1))) / 2;

      const grad = ctx.createLinearGradient(0, h, 0, 0);
      grad.addColorStop(0, '#F28C1E');
      grad.addColorStop(1, '#EE4B20');
      ctx.fillStyle = grad;

      for (let i = 0; i < barCount; i++) {
        let target = 0.08;
        if (isPlaying) {
          if (hasLiveFreq) {
            const binIdx = Math.min(dataArray.length - 1, Math.floor((i / barCount) * 42));
            target = Math.max(0.1, dataArray[binIdx] / 255);
          } else if (!prefersReduced) {
            const wave = Math.sin(time * 0.005 + i * 0.45) * 0.35 + Math.cos(time * 0.003 - i * 0.25) * 0.25;
            target = Math.max(0.14, 0.45 + wave * 0.55);
          } else {
            target = 0.35;
          }
        }

        smoothed[i] += (target - smoothed[i]) * (isPlaying ? 0.22 : 0.12);
        const barH = Math.max(4, smoothed[i] * (h - 4));
        const x = startX + i * (barWidth + gap);
        const y = h - barH;

        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barH, barWidth / 2);
        ctx.fill();
      }

      ctx.restore();
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [analyserRef, isPlaying]);

  const discSize = size === 'lg' ? 'h-44 w-44 sm:h-56 sm:w-56' : 'h-24 w-24 sm:h-36 sm:w-36';
  const innerSize = size === 'lg' ? 'h-20 w-20 sm:h-24 sm:w-24' : 'h-11 w-11 sm:h-16 sm:w-16';

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative flex items-center justify-center">
        {/* Ambient glow ring */}
        <div
          className={`absolute -inset-3 rounded-full bg-brand-gradient blur-2xl transition-opacity duration-700 ${
            isPlaying ? 'opacity-30' : 'opacity-10'
          }`}
          aria-hidden="true"
        />

        {/* Vinyl / Broadcast Disc */}
        <div
          className={`relative ${discSize} rounded-full border-2 border-[#F28C1E]/40 bg-[#0B0D2A] p-2 shadow-2xl transition-transform duration-500 ${
            isPlaying ? 'animate-spin-slow' : ''
          }`}
          style={{
            backgroundImage:
              'repeating-radial-gradient(circle at center, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 1px, transparent 1px, transparent 6px)',
          }}
        >
          <div className="flex h-full w-full items-center justify-center rounded-full border border-white/10">
            <div
              className={`${innerSize} overflow-hidden rounded-full border-2 border-[#F28C1E] bg-white p-1.5 shadow-lg`}
            >
              <img
                src="./logo.png"
                alt="RJ Mobile"
                className="h-full w-full rounded-full object-contain"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Live Frequency Spectrum Bars */}
      <canvas
        ref={canvasRef}
        className={size === 'lg' ? 'h-14 w-full max-w-md' : 'h-11 w-full max-w-xs'}
        aria-hidden="true"
      />
    </div>
  );
};
