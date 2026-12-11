export type LoopMode = 'all' | 'one' | 'off';

export interface Track {
  filename: string;
  src: string;
  name: string;
  cached?: boolean;
  sizeBytes?: number;
}

export interface SyncProgress {
  total: number;
  completed: number;
  currentFile: string | null;
  isSyncing: boolean;
}
