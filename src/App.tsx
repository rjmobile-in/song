import { useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Moon,
  Pause,
  Play,
  Radio,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Sun,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { KioskView } from './components/KioskView';
import { PlaylistPanel } from './components/PlaylistPanel';
import { VisualizerDisc } from './components/VisualizerDisc';
import { formatTime, useStorePlayer } from './hooks/useStorePlayer';
import { useTheme } from './hooks/useTheme';

const SLEEP_OPTIONS = [
  { label: 'Off', value: null },
  { label: '15 min', value: 15 },
  { label: '30 min', value: 30 },
  { label: '60 min', value: 60 },
  { label: '90 min', value: 90 },
] as const;

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const player = useStorePlayer();

  const [kioskOpen, setKioskOpen] = useState(false);
  const [sleepMenuOpen, setSleepMenuOpen] = useState(false);
  const [draggingSeek, setDraggingSeek] = useState(false);
  const [dragRatio, setDragRatio] = useState(0);

  const seekBarRef = useRef<HTMLDivElement | null>(null);
  const sleepRef = useRef<HTMLDivElement | null>(null);

  const pct = draggingSeek
    ? dragRatio * 100
    : player.duration > 0
      ? Math.min(100, (player.currentTime / player.duration) * 100)
      : 0;

  const displayTime = draggingSeek ? dragRatio * player.duration : player.currentTime;

  const calcRatio = (clientX: number) => {
    const el = seekBarRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  };

  // Close sleep menu on outside click
  useEffect(() => {
    if (!sleepMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (sleepRef.current && !sleepRef.current.contains(e.target as Node)) {
        setSleepMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [sleepMenuOpen]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest('input, textarea, select, button, a')) return;

      if (e.code === 'Space') {
        e.preventDefault();
        player.togglePlay();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        player.nextTrack(true);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        player.prevTrack(true);
      } else if (e.key.toLowerCase() === 'm') {
        player.toggleMute();
      } else if (e.key.toLowerCase() === 'k') {
        setKioskOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [player]);

  return (
    <div className="relative min-h-screen flex flex-col">
      {/* Subtle Rajasthani Jaali backdrop */}
      <div className="jaali-pattern pointer-events-none fixed inset-0 -z-10" aria-hidden="true" />
      <div
        className="pointer-events-none fixed -top-40 left-1/2 -z-10 h-96 w-[38rem] -translate-x-1/2 rounded-full bg-[#F28C1E]/15 blur-3xl"
        aria-hidden="true"
      />

      {/* Header */}
      <header className="sticky top-0 z-40 w-full border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/90 pt-[env(safe-area-inset-top)] backdrop-blur-xl transition-colors">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <img
              src="./logo.png"
              alt="RJ Mobile Logo"
              className="h-10 w-10 rounded-xl bg-white p-0.5 object-contain ring-1 ring-[#F28C1E]/40"
            />
            <div className="leading-tight">
              <span className="font-display text-lg font-extrabold tracking-tight text-[var(--text-primary)]">
                <span className="font-serif text-[#F28C1E]">RJ</span> Mobile
              </span>
              <p className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--text-secondary)]">
                <Radio className={`h-3 w-3 text-[#F28C1E] ${player.isPlaying ? 'animate-pulse' : ''}`} />
                <span>Store Radio · Jaipur, Rajgarh &amp; Churu</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setKioskOpen(true)}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-extrabold text-[var(--text-primary)] transition hover:border-[#F28C1E] hover:text-[#F28C1E]"
              title="Open fullscreen Store Display (K)"
            >
              <Maximize2 className="h-4 w-4 text-[#F28C1E]" />
              <span className="hidden sm:inline">Store Display</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition hover:border-[#F28C1E]"
            >
              {theme === 'dark' ? (
                <Sun className="h-5 w-5 text-[#F28C1E]" />
              ) : (
                <Moon className="h-5 w-5 text-[#272A6B]" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-4 sm:px-6 sm:py-6 lg:py-10">
        <div className="grid gap-4 sm:gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left: Player Deck */}
          <section
            aria-label="Audio Player"
            className="glass-card relative rounded-3xl p-4 sm:p-7 backdrop-blur-xl lg:col-span-7"
          >
            {/* Top status pills */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-[#F28C1E]/15 px-3 py-1 text-xs font-extrabold text-[#F28C1E]">
                  {player.tracks.length > 0
                    ? `Track ${player.currentIndex + 1} of ${player.tracks.length}`
                    : 'Loading…'}
                </span>
                {player.wakeLockActive && (
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                    Screen Awake
                  </span>
                )}
              </div>

              {/* Sleep Timer */}
              <div className="relative" ref={sleepRef}>
                <button
                  type="button"
                  onClick={() => setSleepMenuOpen((v) => !v)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition ${
                    player.sleepRemainingSec !== null
                      ? 'border-[#F28C1E] bg-[#F28C1E]/15 text-[#F28C1E]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[#F28C1E]'
                  }`}
                >
                  <Timer className="h-3.5 w-3.5" />
                  <span>
                    {player.sleepRemainingSec !== null
                      ? formatTime(player.sleepRemainingSec)
                      : 'Sleep Timer'}
                  </span>
                </button>

                {sleepMenuOpen && (
                  <div className="absolute right-0 mt-2 w-36 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 shadow-xl z-20">
                    {SLEEP_OPTIONS.map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => {
                          player.setSleepTimer(opt.value);
                          setSleepMenuOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-bold transition ${
                          player.sleepMinutes === opt.value
                            ? 'bg-[#F28C1E]/15 text-[#F28C1E]'
                            : 'text-[var(--text-primary)] hover:bg-[var(--bg-muted)]'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {player.sleepMinutes === opt.value && <span>•</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Centerpiece Disc & Live Spectrum */}
            <div className="my-4 sm:my-6">
              <VisualizerDisc isPlaying={player.isPlaying} analyserRef={player.analyserRef} />
            </div>

            {/* Track Title */}
            <div className="text-center">
              <h1 className="font-display text-xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                {player.currentTrack ? player.currentTrack.name : 'Loading playlist…'}
              </h1>
              <p className="mt-1 text-xs font-semibold text-[var(--text-secondary)]">
                RJ Mobile Store Anthem
              </p>
            </div>

            {player.autoplayHint && (
              <div className="mt-4 rounded-xl border border-dashed border-[#F28C1E]/50 bg-[#F28C1E]/10 px-4 py-2.5 text-center text-xs font-semibold text-[var(--text-primary)]">
                Press Play to start audio. Browsers require a tap before playback.
              </div>
            )}

            {/* Seekbar */}
            <div className="mt-6">
              <div
                ref={seekBarRef}
                role="slider"
                tabIndex={0}
                aria-label="Seek track position"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(pct)}
                onPointerDown={(e) => {
                  setDraggingSeek(true);
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDragRatio(calcRatio(e.clientX));
                }}
                onPointerMove={(e) => {
                  if (draggingSeek) setDragRatio(calcRatio(e.clientX));
                }}
                onPointerUp={(e) => {
                  if (!draggingSeek) return;
                  const ratio = calcRatio(e.clientX);
                  setDraggingSeek(false);
                  player.seekTo(ratio);
                }}
                className="group relative flex h-6 cursor-pointer items-center touch-none"
              >
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
                  <div
                    className="h-full rounded-full bg-brand-gradient transition-[width] duration-75"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div
                  className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 rounded-full border-2 border-white bg-[#EE4B20] shadow-md transition-transform group-hover:scale-110"
                  style={{ left: `${pct}%` }}
                />
              </div>
              <div className="flex justify-between text-xs font-bold tabular-nums text-[var(--text-secondary)]">
                <span>{formatTime(displayTime)}</span>
                <span>{formatTime(player.duration)}</span>
              </div>
            </div>

            {/* Transport Controls */}
            <div className="mt-5 flex items-center justify-center gap-3 sm:gap-5">
              <button
                type="button"
                onClick={player.toggleShuffle}
                aria-pressed={player.isShuffle}
                aria-label="Toggle shuffle"
                title="Shuffle"
                className={`flex h-11 w-11 items-center justify-center rounded-full border transition active:scale-95 ${
                  player.isShuffle
                    ? 'border-[#F28C1E] bg-[#F28C1E]/15 text-[#F28C1E]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[#F28C1E]'
                }`}
              >
                <Shuffle className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => player.prevTrack(true)}
                aria-label="Previous song"
                className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition hover:border-[#F28C1E] hover:text-[#F28C1E] active:scale-95"
              >
                <SkipBack className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={player.togglePlay}
                aria-label={player.isPlaying ? 'Pause' : 'Play'}
                className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-gradient text-white shadow-lg shadow-[#EE4B20]/30 transition hover:brightness-105 active:scale-95"
              >
                {player.isPlaying ? (
                  <Pause className="h-7 w-7 fill-current" />
                ) : (
                  <Play className="h-7 w-7 fill-current ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => player.nextTrack(true)}
                aria-label="Next song"
                className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition hover:border-[#F28C1E] hover:text-[#F28C1E] active:scale-95"
              >
                <SkipForward className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={player.cycleLoopMode}
                aria-label={`Loop mode: ${player.loopMode}`}
                title={
                  player.loopMode === 'one'
                    ? 'Repeating current song'
                    : player.loopMode === 'all'
                      ? 'Repeating playlist'
                      : 'Repeat off'
                }
                className={`flex h-11 w-11 items-center justify-center rounded-full border transition active:scale-95 ${
                  player.loopMode !== 'off'
                    ? 'border-[#F28C1E] bg-[#F28C1E]/15 text-[#F28C1E]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[#F28C1E]'
                }`}
              >
                {player.loopMode === 'one' ? (
                  <Repeat1 className="h-4 w-4" />
                ) : (
                  <Repeat className="h-4 w-4" />
                )}
              </button>
            </div>

            {/* Volume & Mode Footer */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-4">
              <div className="flex items-center gap-2.5 flex-1 min-w-[160px] max-w-xs">
                <button
                  type="button"
                  onClick={player.toggleMute}
                  aria-label={player.isMuted ? 'Unmute' : 'Mute'}
                  className="text-[var(--text-secondary)] hover:text-[#F28C1E] transition"
                >
                  {player.isMuted || player.volume === 0 ? (
                    <VolumeX className="h-4 w-4 text-[#EE4B20]" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={player.isMuted ? 0 : player.volume}
                  onChange={(e) => player.setVolume(Number(e.target.value))}
                  aria-label="Volume"
                  className="h-1.5 w-full cursor-pointer accent-[#F28C1E]"
                />
              </div>

              <span className="text-xs font-semibold text-[var(--text-secondary)]">
                {player.loopMode === 'one'
                  ? 'Repeating current song'
                  : player.loopMode === 'all'
                    ? 'Playlist repeats automatically'
                    : 'Stops after last song'}
              </span>
            </div>
          </section>

          {/* Right: Playlist & Offline Cache */}
          <div className="lg:col-span-5">
            <PlaylistPanel
              tracks={player.tracks}
              currentIndex={player.currentIndex}
              isPlaying={player.isPlaying}
              cachedFiles={player.cachedFiles}
              syncProgress={player.syncProgress}
              playlistSource={player.playlistSource}
              onSelectTrack={(idx) => void player.loadTrack(idx, true)}
              onSyncOffline={() => void player.syncOfflineNow(true)}
              onRefreshPlaylist={() => void player.refreshPlaylist(true)}
            />
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--border-subtle)] py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-center text-xs font-semibold text-[var(--text-secondary)]">
        <span className="font-serif font-bold text-[#F28C1E]">RJ</span> Mobile · Store Audio Broadcaster
      </footer>

      {/* Store Kiosk Mode */}
      {kioskOpen && (
        <KioskView
          track={player.currentTrack}
          trackIndex={player.currentIndex}
          totalTracks={player.tracks.length}
          isPlaying={player.isPlaying}
          currentTime={player.currentTime}
          duration={player.duration}
          analyserRef={player.analyserRef}
          onTogglePlay={player.togglePlay}
          onPrev={() => player.prevTrack(true)}
          onNext={() => player.nextTrack(true)}
          onExit={() => setKioskOpen(false)}
        />
      )}
    </div>
  );
}
