import React, { useEffect } from 'react';
import { Minimize2, Pause, Play, Radio, SkipBack, SkipForward } from 'lucide-react';
import { formatTime } from '../hooks/useStorePlayer';
import type { Track } from '../types/song';
import { VisualizerDisc } from './VisualizerDisc';

interface KioskViewProps {
  track: Track | null;
  trackIndex: number;
  totalTracks: number;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  analyserRef: React.MutableRefObject<AnalyserNode | null>;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onExit: () => void;
}

export const KioskView: React.FC<KioskViewProps> = ({
  track,
  trackIndex,
  totalTracks,
  isPlaying,
  currentTime,
  duration,
  analyserRef,
  onTogglePlay,
  onPrev,
  onNext,
  onExit,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onExit();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onExit]);

  const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#0B0D2A] text-white p-5 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-10">
      <div className="jaali-pattern pointer-events-none absolute inset-0" aria-hidden="true" />
      <div
        className="pointer-events-none absolute -top-32 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-[#F28C1E]/20 blur-3xl"
        aria-hidden="true"
      />

      {/* Top bar */}
      <div className="relative z-10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img
            src="./logo.png"
            alt="RJ Mobile"
            className="h-11 w-11 rounded-xl bg-white/95 p-1 object-contain ring-1 ring-[#F28C1E]/50"
          />
          <div>
            <p className="font-display text-lg font-extrabold tracking-tight">
              <span className="font-serif text-[#F28C1E]">RJ</span> Mobile
            </p>
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#F28C1E]">
              <Radio className={`h-3.5 w-3.5 ${isPlaying ? 'animate-pulse' : ''}`} />
              <span>Showroom Broadcast · Track {totalTracks ? trackIndex + 1 : 0}/{totalTracks}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-md transition hover:border-[#F28C1E] hover:bg-white/15"
        >
          <Minimize2 className="h-4 w-4 text-[#F28C1E]" />
          <span>Exit Display</span>
        </button>
      </div>

      {/* Centerpiece */}
      <div className="relative z-10 mx-auto flex w-full max-w-2xl flex-col items-center text-center">
        <VisualizerDisc isPlaying={isPlaying} analyserRef={analyserRef} size="lg" />

        <h1 className="mt-6 font-display text-3xl font-extrabold tracking-tight sm:text-5xl">
          {track ? track.name : 'No track loaded'}
        </h1>
        <p className="mt-2 text-sm font-semibold text-white/65">
          RJ Mobile — Smart Phone, Smart Choice
        </p>

        {/* Progress */}
        <div className="mt-8 w-full max-w-lg">
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-brand-gradient transition-[width] duration-200"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="mt-2 flex justify-between text-xs font-bold tabular-nums text-white/60">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>
      </div>

      {/* Bottom quick controls */}
      <div className="relative z-10 flex items-center justify-center gap-5">
        <button
          type="button"
          onClick={onPrev}
          aria-label="Previous song"
          className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition hover:border-[#F28C1E] active:scale-95"
        >
          <SkipBack className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? 'Pause' : 'Play'}
          className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-gradient text-white shadow-xl shadow-[#EE4B20]/30 transition hover:brightness-110 active:scale-95"
        >
          {isPlaying ? <Pause className="h-7 w-7 fill-current" /> : <Play className="h-7 w-7 fill-current ml-0.5" />}
        </button>
        <button
          type="button"
          onClick={onNext}
          aria-label="Next song"
          className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition hover:border-[#F28C1E] active:scale-95"
        >
          <SkipForward className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
};
