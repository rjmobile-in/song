import type { Track } from '../types/song';

const DB_NAME = 'RJ_SONGS_OFFLINE_CACHE';
const STORE_NAME = 'songs';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function runIdb<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T | null> {
  try {
    const db = await openDB();
    return await new Promise<T | null>((resolve) => {
      const tx = db.transaction(STORE_NAME, mode);
      const rq = fn(tx.objectStore(STORE_NAME));
      rq.onsuccess = () => resolve(rq.result ?? null);
      rq.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function getCachedBlob(filename: string): Promise<Blob | null> {
  return runIdb<Blob>('readonly', (s) => s.get(filename));
}

export async function putCachedBlob(filename: string, blob: Blob): Promise<void> {
  await runIdb('readwrite', (s) => s.put(blob, filename));
}

export async function deleteCachedBlob(filename: string): Promise<void> {
  await runIdb('readwrite', (s) => s.delete(filename));
}

export async function getCachedKeys(): Promise<string[]> {
  const keys = await runIdb<IDBValidKey[]>('readonly', (s) => s.getAllKeys());
  return (keys ?? []).map(String);
}

export async function getCachedSizes(): Promise<Record<string, number>> {
  const keys = await getCachedKeys();
  const sizes: Record<string, number> = {};
  for (const key of keys) {
    const blob = await getCachedBlob(key);
    if (blob) sizes[key] = blob.size;
  }
  return sizes;
}

export async function syncTracksOffline(
  tracks: Track[],
  options?: {
    force?: boolean;
    onProgress?: (completed: number, total: number, currentFile: string | null) => void;
  }
): Promise<Set<string>> {
  const force = options?.force ?? false;
  const onProgress = options?.onProgress;

  if (!tracks.length) return new Set();

  const existingKeys = await getCachedKeys();
  const validSet = new Set(tracks.map((t) => t.filename));

  // Prune removed songs from offline cache
  for (const oldKey of existingKeys) {
    if (!validSet.has(oldKey)) {
      await deleteCachedBlob(oldKey);
    }
  }

  const toDownload = force
    ? tracks
    : tracks.filter((t) => !existingKeys.includes(t.filename));

  let completed = tracks.length - toDownload.length;
  onProgress?.(completed, tracks.length, null);

  for (const track of toDownload) {
    onProgress?.(completed, tracks.length, track.name);
    try {
      const res = await fetch(track.src, { cache: force ? 'reload' : 'default' });
      if (res.ok) {
        const blob = await res.blob();
        if (blob.size > 1000) {
          await putCachedBlob(track.filename, blob);
        }
      }
    } catch {
      // Ignore transient network errors during background sync
    }
    completed += 1;
    onProgress?.(completed, tracks.length, track.name);
  }

  onProgress?.(tracks.length, tracks.length, null);
  return new Set(await getCachedKeys());
}
