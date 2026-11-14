export const ImportStatus = {
  Queued: 'queued',
  Running: 'running',
  Paused: 'paused',
  Completed: 'completed',
  Failed: 'failed',
  Cancelled: 'cancelled',
} as const;

export type ImportStatus = (typeof ImportStatus)[keyof typeof ImportStatus];

export type ImportFilter = ImportStatus | 'all';

export const importActions = ['pause', 'resume', 'cancel'] as const;
export type ImportAction = (typeof importActions)[number];

// The HTTP contract uses ISO strings rather than exposing database driver types.
export interface ImportRun {
  id: string;
  filename: string;
  status: ImportStatus;
  totalRows: number;
  processedRows: number;
  error: string | null;
  createdAt: string;
  finishedAt: string | null;
}

export interface PulseHealth {
  status: 'live' | 'reconnecting' | 'failed';
  resyncCount: number;
  lastResyncedAt: string | null;
  syncLatencyMs: number | null;
}

export interface CompletionEvent {
  op: 'insert' | 'update' | 'delete';
  importId: string;
  filename: string;
  receivedAt: string;
}

export type ImportActivity = Pick<
  ImportRun,
  'id' | 'filename' | 'status' | 'processedRows' | 'totalRows' | 'finishedAt'
>;

export interface ImportSnapshot {
  activity: ImportActivity[];
  runs: ImportRun[];
  summary: { active: number; completed: number; imported: number };
  health: PulseHealth;
  events: CompletionEvent[];
  maxConcurrentImports: number;
}

export const importFixtures = ['valid', 'invalid'] as const;

export type ImportFixture = (typeof importFixtures)[number];
