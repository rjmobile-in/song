import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CloudDownload,
  Loader2,
  Music2,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import type { SyncProgress, Track } from '../types/song';

interface PlaylistPanelProps {
  tracks: Track[];
  currentIndex: number;
  isPlaying: boolean;
  cachedFiles: Set<string>;
  syncProgress: SyncProgress;
  playlistSource: 'github' | 'cache' | 'bundled';
  onSelectTrack: (index: number) => void;
  onSyncOffline: () => void;
  onRefreshPlaylist: () => void;
}

export const PlaylistPanel: React.FC<PlaylistPanelProps> = ({
  tracks,
  currentIndex,
  isPlaying,
  cachedFiles,
  syncProgress,
  playlistSource,
  onSelectTrack,
  onSyncOffline,
  onRefreshPlaylist,
}) => {
  const [query, setQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tracks
      .map((track, idx) => ({ track, idx }))
      .filter(({ track }) => !q || track.name.toLowerCase().includes(q));
  }, [tracks, query]);

  const cachedCount = useMemo(
    () => tracks.filter((t) => cachedFiles.has(t.filename)).length,
    [tracks, cachedFiles]
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.resolve(onRefreshPlaylist());
    } finally {
      window.setTimeout(() => setRefreshing(false), 500);
    }
  };

  return (
    <section
      aria-label="Store Playlist"
      className="glass-card flex flex-col rounded-3xl p-4 sm:p-6 backdrop-blur-xl"
    >
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-display text-lg font-extrabold tracking-tight text-[var(--text-primary)]">
              Store Playlist
            </h2>
            <span className="rounded-full bg-[#F28C1E]/15 px-2.5 py-0.5 text-xs font-extrabold text-[#F28C1E]">
              {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}
            </span>
          </div>
          <p className="mt-0.5 text-xs font-medium text-[var(--text-secondary)]">
            {cachedCount}/{tracks.length} saved offline
            {playlistSource === 'github' ? ' · Synced with GitHub' : ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onSyncOffline}
            disabled={syncProgress.isSyncing || tracks.length === 0}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-bold text-[var(--text-primary)] transition hover:border-[#F28C1E] hover:text-[#F28C1E] disabled:opacity-60"
            title="Download all tracks for offline store playback"
          >
            {syncProgress.isSyncing ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F28C1E]" />
                <span>
                  {syncProgress.completed}/{syncProgress.total}
                </span>
              </>
            ) : (
              <>
                <CloudDownload className="h-3.5 w-3.5 text-[#F28C1E]" />
                <span>{cachedCount === tracks.length && tracks.length > 0 ? 'All Cached' : 'Sync Offline'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleRefresh}
            aria-label="Refresh playlist from repository"
            title="Check for new songs"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition hover:border-[#F28C1E] hover:text-[#F28C1E]"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin text-[#F28C1E]' : ''}`} />
          </button>
        </div>
      </div>

      {/* Search bar */}
      <div className="relative mt-4">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search store songs..."
          aria-label="Search store songs"
          className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-10 pr-9 text-sm font-medium text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus:border-[#F28C1E] focus:outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Track List */}
      <ul className="playlist-scroll mt-4 max-h-[420px] space-y-1.5 overflow-y-auto pr-1">
        {filtered.length === 0 ? (
          <li className="flex flex-col items-center justify-center py-10 text-center">
            <Music2 className="h-8 w-8 text-[var(--text-secondary)]/50" />
            <p className="mt-2 text-sm font-semibold text-[var(--text-secondary)]">
              {tracks.length === 0 ? 'No songs found in repository.' : 'No matching tracks.'}
            </p>
          </li>
        ) : (
          filtered.map(({ track, idx }) => {
            const active = idx === currentIndex;
            const isCached = cachedFiles.has(track.filename);

            return (
              <li key={track.filename}>
                <button
                  type="button"
                  onClick={() => onSelectTrack(idx)}
                  className={`group flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-left transition ${
                    active
                      ? 'border border-[#F28C1E]/40 bg-gradient-to-r from-[#F28C1E]/15 to-[#EE4B20]/10 shadow-sm'
                      : 'border border-transparent hover:bg-[var(--bg-muted)]'
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold tabular-nums ${
                      active
                        ? 'bg-brand-gradient text-white shadow-sm'
                        : 'bg-[var(--bg-muted)] text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {active && isPlaying ? (
                      <span className="flex items-end gap-0.5 h-3.5" aria-hidden="true">
                        <span className="w-0.5 bg-white rounded-full animate-pulse h-2" />
                        <span className="w-0.5 bg-white rounded-full animate-pulse h-3.5" />
                        <span className="w-0.5 bg-white rounded-full animate-pulse h-2.5" />
                      </span>
                    ) : (
                      idx + 1
                    )}
                  </span>

                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate text-sm font-bold ${
                        active ? 'text-[#F28C1E]' : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {track.name}
                    </p>
                    <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                      {active ? (isPlaying ? 'Now Playing' : 'Paused') : 'RJ Mobile Store Anthem'}
                    </p>
                  </div>

                  {isCached && (
                    <span
                      title="Available offline"
                      className="shrink-0 text-emerald-500"
                      aria-label="Cached offline"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                    </span>
                  )}
                </button>
              </li>
            );
          })
        )}
      </ul>
    </section>
  );
};
