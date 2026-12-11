import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getCachedBlob,
  getCachedKeys,
  syncTracksOffline,
} from '../lib/offlineCache';
import { fetchSongFilenames, toTrack } from '../lib/playlistApi';
import type { LoopMode, SyncProgress, Track } from '../types/song';

const CHECK_INTERVAL_MS = 30 * 60_000;

export function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function useStorePlayer() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceConnectedRef = useRef(false);
  const objectUrlRef = useRef<string | null>(null);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const errorStreakRef = useRef(0);

  const [tracks, setTracks] = useState<Track[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(() => {
    try {
      const saved = localStorage.getItem('rj_songs_vol');
      return saved !== null ? Math.min(1, Math.max(0, Number(saved))) : 0.9;
    } catch {
      return 0.9;
    }
  });
  const [isMuted, setIsMuted] = useState(false);
  const [loopMode, setLoopMode] = useState<LoopMode>('all');
  const [isShuffle, setIsShuffle] = useState(false);
  const [autoplayHint, setAutoplayHint] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [cachedFiles, setCachedFiles] = useState<Set<string>>(new Set());
  const [syncProgress, setSyncProgress] = useState<SyncProgress>({
    total: 0,
    completed: 0,
    currentFile: null,
    isSyncing: false,
  });
  const [sleepMinutes, setSleepMinutes] = useState<number | null>(null);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);
  const [playlistSource, setPlaylistSource] = useState<'github' | 'cache' | 'bundled'>('bundled');

  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;
  const indexRef = useRef(currentIndex);
  indexRef.current = currentIndex;
  const loopRef = useRef(loopMode);
  loopRef.current = loopMode;
  const shuffleRef = useRef(isShuffle);
  shuffleRef.current = isShuffle;

  const ensureAnalyser = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || sourceConnectedRef.current) {
      if (audioCtxRef.current?.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.82;
      const source = ctx.createMediaElementSource(audio);
      source.connect(analyser);
      analyser.connect(ctx.destination);
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      sourceConnectedRef.current = true;
    } catch {
      // Fallback: visualizer runs in ambient mode if Web Audio API is unavailable
    }
  }, []);

  const acquireWakeLock = useCallback(async () => {
    try {
      if ('wakeLock' in navigator && !wakeLockRef.current) {
        const lock = await navigator.wakeLock.request('screen');
        wakeLockRef.current = lock;
        setWakeLockActive(true);
        lock.addEventListener('release', () => {
          wakeLockRef.current = null;
          setWakeLockActive(false);
        });
      }
    } catch {
      setWakeLockActive(false);
    }
  }, []);

  const releaseWakeLock = useCallback(() => {
    try {
      wakeLockRef.current?.release();
    } catch {
      // ignore
    }
    wakeLockRef.current = null;
    setWakeLockActive(false);
  }, []);

  const updateMediaSession = useCallback((track: Track | undefined, playing: boolean) => {
    if (!('mediaSession' in navigator) || !track) return;
    const logoUrl = new URL('./logo.png', window.location.href).href;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.name,
      artist: 'RJ Mobile Jaipur',
      album: 'Store Radio',
      artwork: [{ src: logoUrl, sizes: '512x512', type: 'image/png' }],
    });
    navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
  }, []);

  const playAudio = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;
    ensureAnalyser();
    try {
      await audio.play();
      setAutoplayHint(false);
    } catch (err) {
      if ((err as Error)?.name === 'NotAllowedError') {
        setAutoplayHint(true);
      }
    }
  }, [ensureAnalyser]);

  const loadTrack = useCallback(
    async (targetIndex: number, autoplay: boolean) => {
      const list = tracksRef.current;
      const audio = audioRef.current;
      if (!list.length || !audio) return;

      const safeIdx = ((targetIndex % list.length) + list.length) % list.length;
      const track = list[safeIdx];
      setCurrentIndex(safeIdx);
      indexRef.current = safeIdx;
      setCurrentTime(0);
      setDuration(0);

      if (objectUrlRef.current) {
        try {
          URL.revokeObjectURL(objectUrlRef.current);
        } catch {
          // ignore
        }
        objectUrlRef.current = null;
      }

      let resolvedSrc = track.src;
      try {
        const blob = await getCachedBlob(track.filename);
        if (blob && blob.size > 1000) {
          objectUrlRef.current = URL.createObjectURL(blob);
          resolvedSrc = objectUrlRef.current;
        }
      } catch {
        // fallback to network src
      }

      audio.src = resolvedSrc;
      audio.loop = loopRef.current === 'one';
      updateMediaSession(track, autoplay);

      if (autoplay) {
        await playAudio();
      }
    },
    [playAudio, updateMediaSession]
  );

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      void playAudio();
    } else {
      audio.pause();
    }
  }, [playAudio]);

  const nextTrack = useCallback(
    (autoplay = true) => {
      const list = tracksRef.current;
      if (!list.length) return;
      if (shuffleRef.current && list.length > 1) {
        let rand = Math.floor(Math.random() * list.length);
        if (rand === indexRef.current) {
          rand = (rand + 1) % list.length;
        }
        void loadTrack(rand, autoplay);
      } else {
        void loadTrack(indexRef.current + 1, autoplay);
      }
    },
    [loadTrack]
  );

  const prevTrack = useCallback(
    (autoplay = true) => {
      const audio = audioRef.current;
      if (audio && audio.currentTime > 3) {
        audio.currentTime = 0;
        return;
      }
      void loadTrack(indexRef.current - 1, autoplay);
    },
    [loadTrack]
  );

  const seekTo = useCallback((ratio: number) => {
    const audio = audioRef.current;
    if (!audio || !audio.duration) return;
    const clamped = Math.min(1, Math.max(0, ratio));
    audio.currentTime = clamped * audio.duration;
    setCurrentTime(audio.currentTime);
  }, []);

  const setVolume = useCallback((val: number) => {
    const clamped = Math.min(1, Math.max(0, val));
    setVolumeState(clamped);
    setIsMuted(clamped === 0);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
      audioRef.current.muted = clamped === 0;
    }
    try {
      localStorage.setItem('rj_songs_vol', String(clamped));
    } catch {
      // ignore
    }
  }, []);

  const toggleMute = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    audio.muted = nextMuted;
  }, [isMuted]);

  const cycleLoopMode = useCallback(() => {
    setLoopMode((prev) => {
      const next: LoopMode = prev === 'all' ? 'one' : prev === 'one' ? 'off' : 'all';
      if (audioRef.current) {
        audioRef.current.loop = next === 'one';
      }
      return next;
    });
  }, []);

  const setSleepTimer = useCallback((minutes: number | null) => {
    setSleepMinutes(minutes);
    setSleepRemainingSec(minutes ? minutes * 60 : null);
  }, []);

  const syncOfflineNow = useCallback(async (force = false) => {
    const list = tracksRef.current;
    if (!list.length) return;
    setSyncProgress({ total: list.length, completed: 0, currentFile: null, isSyncing: true });
    const cached = await syncTracksOffline(list, {
      force,
      onProgress: (completed, total, currentFile) => {
        setSyncProgress({ total, completed, currentFile, isSyncing: true });
      },
    });
    setCachedFiles(cached);
    setSyncProgress({ total: list.length, completed: cached.size, currentFile: null, isSyncing: false });
  }, []);

  const refreshPlaylist = useCallback(
    async (force = false) => {
      const { files, source } = await fetchSongFilenames(force);
      setPlaylistSource(source);
      const nextTracks = files.map(toTrack);
      const existingCached = await getCachedKeys();
      setCachedFiles(new Set(existingCached));

      const prevSrcs = tracksRef.current.map((t) => t.src).join('|');
      const nextSrcs = nextTracks.map((t) => t.src).join('|');

      if (prevSrcs !== nextSrcs) {
        const wasEmpty = tracksRef.current.length === 0;
        const currentSrc = tracksRef.current[indexRef.current]?.src;
        setTracks(nextTracks);
        tracksRef.current = nextTracks;

        if (nextTracks.length > 0) {
          const foundIdx = currentSrc ? nextTracks.findIndex((t) => t.src === currentSrc) : -1;
          const nextIdx = foundIdx >= 0 ? foundIdx : 0;
          if (wasEmpty) {
            void loadTrack(nextIdx, false);
          } else {
            setCurrentIndex(nextIdx);
          }
        }
      }

      if (nextTracks.length > 0) {
        // Background sync uncached tracks silently
        syncTracksOffline(nextTracks).then((keys) => setCachedFiles(keys));
      }
    },
    [loadTrack]
  );

  // Initialize audio element & event listeners
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audio.volume = volume;
    audioRef.current = audio;

    const onPlay = () => {
      setIsPlaying(true);
      void acquireWakeLock();
      updateMediaSession(tracksRef.current[indexRef.current], true);
    };
    const onPause = () => {
      if (!audio.ended) {
        setIsPlaying(false);
        releaseWakeLock();
      }
      updateMediaSession(tracksRef.current[indexRef.current], false);
    };
    const onPlaying = () => {
      errorStreakRef.current = 0;
    };
    const onLoadedMetadata = () => {
      setDuration(audio.duration || 0);
    };
    const onTimeUpdate = () => {
      setCurrentTime(audio.currentTime || 0);
      if ('mediaSession' in navigator && 'setPositionState' in navigator.mediaSession && audio.duration && Number.isFinite(audio.duration)) {
        try {
          navigator.mediaSession.setPositionState({
            duration: audio.duration,
            playbackRate: audio.playbackRate || 1,
            position: Math.min(Math.max(audio.currentTime, 0), audio.duration),
          });
        } catch {
          // ignore
        }
      }
    };
    const onEnded = () => {
      if (loopRef.current === 'one') {
        audio.currentTime = 0;
        void playAudio();
      } else if (loopRef.current === 'off' && !shuffleRef.current && indexRef.current >= tracksRef.current.length - 1) {
        setIsPlaying(false);
        releaseWakeLock();
      } else {
        nextTrack(true);
      }
    };
    const onError = () => {
      if (!audio.getAttribute('src')) return;
      const track = tracksRef.current[indexRef.current];
      if (track && audio.src.startsWith('blob:')) {
        audio.src = track.src;
        void playAudio();
        return;
      }
      errorStreakRef.current += 1;
      if (errorStreakRef.current < tracksRef.current.length) {
        setTimeout(() => nextTrack(true), 750);
      } else {
        setIsPlaying(false);
      }
    };

    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    if ('mediaSession' in navigator) {
      const bind = (action: MediaSessionAction, handler: MediaSessionActionHandler) => {
        try {
          navigator.mediaSession.setActionHandler(action, handler);
        } catch {
          // ignore unsupported action
        }
      };
      bind('play', () => void playAudio());
      bind('pause', () => audio.pause());
      bind('previoustrack', () => prevTrack(true));
      bind('nexttrack', () => nextTrack(true));
      bind('seekto', (details) => {
        if (details.seekTime !== undefined && audio.duration) {
          audio.currentTime = Math.min(Math.max(details.seekTime, 0), audio.duration);
        }
      });
    }

    void refreshPlaylist(false);
    const interval = window.setInterval(() => void refreshPlaylist(true), CHECK_INTERVAL_MS);

    return () => {
      window.clearInterval(interval);
      audio.pause();
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
      releaseWakeLock();
      if (objectUrlRef.current) {
        try {
          URL.revokeObjectURL(objectUrlRef.current);
        } catch {
          // ignore
        }
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sleep timer countdown
  useEffect(() => {
    if (sleepRemainingSec === null) return;
    if (sleepRemainingSec <= 0) {
      audioRef.current?.pause();
      setSleepMinutes(null);
      setSleepRemainingSec(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setSleepRemainingSec((s) => (s !== null ? s - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [sleepRemainingSec]);

  // Re-acquire wake lock when tab becomes visible
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && audioRef.current && !audioRef.current.paused) {
        void acquireWakeLock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [acquireWakeLock]);

  return {
    tracks,
    currentIndex,
    currentTrack: tracks[currentIndex] ?? null,
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    loopMode,
    isShuffle,
    autoplayHint,
    wakeLockActive,
    cachedFiles,
    syncProgress,
    sleepMinutes,
    sleepRemainingSec,
    playlistSource,
    analyserRef,
    loadTrack,
    togglePlay,
    nextTrack,
    prevTrack,
    seekTo,
    setVolume,
    toggleMute,
    cycleLoopMode,
    toggleShuffle: () => setIsShuffle((s) => !s),
    setSleepTimer,
    syncOfflineNow,
    refreshPlaylist,
  };
}
