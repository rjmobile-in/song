import type { Track } from '../types/song';

const FOLDER = 'songs';
const DEFAULT_OWNER = 'rjmobile-in';
const DEFAULT_REPO = 'song';
const CACHE_KEY = 'rj_songs_gh_v2';
const CACHE_MINUTES = 30;
const AUDIO_EXT = /\.(mp3|wav|ogg|m4a|aac|flac)$/i;

export function toTrack(filename: string): Track {
  return {
    filename,
    src: `${FOLDER}/${encodeURIComponent(filename)}`,
    name: filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim(),
  };
}

function getRepoInfo(): { owner: string; repo: string } {
  let owner = DEFAULT_OWNER;
  let repo = DEFAULT_REPO;

  if (typeof window !== 'undefined') {
    const q = new URLSearchParams(window.location.search).get('repo');
    if (q && q.includes('/')) {
      const parts = q.split('/');
      if (parts[0] && parts[1]) {
        owner = parts[0];
        repo = parts[1];
      }
    } else if (/\.github\.io$/i.test(window.location.hostname)) {
      const hostOwner = window.location.hostname.split('.')[0];
      const pathRepo = window.location.pathname.split('/')[1];
      if (hostOwner) owner = hostOwner;
      if (pathRepo) repo = pathRepo;
    }
  }

  return { owner, repo };
}

export async function fetchSongFilenames(force = false): Promise<{
  files: string[];
  source: 'github' | 'cache' | 'bundled';
}> {
  let cached: { time: number; files: string[] } | null = null;
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) cached = JSON.parse(raw);
  } catch {
    cached = null;
  }

  if (!force && cached && Date.now() - cached.time < CACHE_MINUTES * 60_000 && cached.files.length > 0) {
    return { files: cached.files, source: 'cache' };
  }

  try {
    const { owner, repo } = getRepoInfo();
    const res = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/contents/${FOLDER}`,
      { headers: { Accept: 'application/vnd.github+json' } }
    );
    if (!res.ok) throw new Error(`GitHub HTTP ${res.status}`);
    const data = (await res.json()) as Array<{ type: string; name: string }>;
    const files = data
      .filter((f) => f.type === 'file' && AUDIO_EXT.test(f.name))
      .map((f) => f.name)
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));

    if (files.length > 0) {
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify({ time: Date.now(), files }));
      } catch {
        // ignore quota errors
      }
      return { files, source: 'github' };
    }
  } catch {
    // Fallback to cache or bundled manifest
  }

  if (cached && cached.files.length > 0) {
    return { files: cached.files, source: 'cache' };
  }

  const bundled = typeof __BUNDLED_SONGS__ !== 'undefined' ? __BUNDLED_SONGS__ : [];
  return { files: bundled, source: 'bundled' };
}
