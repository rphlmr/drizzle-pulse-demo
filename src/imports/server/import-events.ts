import type { Context } from 'hono';
import { streamSSE } from 'hono/streaming';

import { ImportStatus, type ImportFilter, type ImportSnapshot } from '../contract';
import type { startImportPulse } from '../../pulse/runtime';
import { maxConcurrentImports } from './config';

/**
 * Build the payload for one tab from the current in-memory rows.
 * The table is filtered by status. The activity and summary include imports across all filters.
 */
export function importSnapshot(
  { imports, health, recentEvents }: Awaited<ReturnType<typeof startImportPulse>>,
  filter: ImportFilter,
  reconnecting: boolean,
): ImportSnapshot {
  const rows = imports.list();
  const unfinished = rows.filter((row) => row.finishedAt === null);
  const recentlyFinished = rows
    .filter((row) => row.finishedAt !== null)
    .sort(
      (first, second) => (second.finishedAt?.getTime() ?? 0) - (first.finishedAt?.getTime() ?? 0),
    )
    .slice(0, 10);

  return {
    activity: [...unfinished, ...recentlyFinished].map((run) => ({
      id: run.id,
      filename: run.filename,
      status: run.status,
      processedRows: run.processedRows,
      totalRows: run.totalRows,
      finishedAt: run.finishedAt?.toISOString() ?? null,
    })),
    runs: rows
      .filter((row) => filter === 'all' || row.status === filter)
      .sort((first, second) => second.createdAt.getTime() - first.createdAt.getTime())
      .slice(0, 10)
      .map((row) => ({
        id: row.id,
        filename: row.filename,
        status: row.status,
        totalRows: row.totalRows,
        processedRows: row.processedRows,
        error: row.error,
        createdAt: row.createdAt.toISOString(),
        finishedAt: row.finishedAt?.toISOString() ?? null,
      })),
    summary: {
      active: rows.filter((row) => row.status === ImportStatus.Running).length,
      completed: rows.filter((row) => row.status === ImportStatus.Completed).length,
      imported: rows.reduce((total, row) => total + row.processedRows, 0),
    },
    health: {
      status: health.failed ? 'failed' : reconnecting ? 'reconnecting' : 'live',
      resyncCount: health.resyncCount,
      lastResyncedAt: health.lastResyncedAt?.toISOString() ?? null,
      syncLatencyMs: health.syncLatencyMs,
    },
    events: recentEvents.map((event) => ({
      ...event,
      receivedAt: event.receivedAt.toISOString(),
    })),
    maxConcurrentImports,
  };
}

/**
 * Send the initial snapshot over SSE, then send a fresh one when the import state changes.
 * Each tab reads the same Pulse collection. A slow tab receives the latest state when it can
 * accept another write. Closing the connection removes its listener and heartbeat.
 */
export function streamImportUpdates(
  context: Context,
  readSnapshot: () => ImportSnapshot,
  importListeners: Set<() => void>,
  closeStreams: Set<() => void>,
) {
  const response = streamSSE(context, async (stream) => {
    const close = () => stream.abort();
    closeStreams.add(close);

    let dirty = true;
    let wake = () => {};
    stream.onAbort(() => wake());

    const onImportChange = () => {
      dirty = true;
      wake();
    };
    importListeners.add(onImportChange);
    const heartbeat = setInterval(() => wake(), 15000);

    try {
      // Await each write. A slow reader only needs the latest snapshot.
      while (!stream.aborted) {
        if (!dirty) {
          await new Promise<void>((resolve) => {
            wake = resolve;
          });
          wake = () => {};

          if (!dirty && !stream.aborted) {
            await stream.write(': heartbeat\n\n');
          }
          continue;
        }

        // Let synchronous callbacks for the same commit finish before reading the snapshot.
        await Promise.resolve();
        if (stream.aborted) break;
        dirty = false;

        await stream.writeSSE({
          event: 'imports',
          data: JSON.stringify(readSnapshot()),
        });
      }
    } finally {
      clearInterval(heartbeat);
      importListeners.delete(onImportChange);
      closeStreams.delete(close);
    }
  });

  response.headers.set('Cache-Control', 'no-cache, no-transform');
  // Close the dedicated HTTP/1 connection as soon as the event stream ends.
  response.headers.set('Connection', 'close');
  response.headers.set('X-Accel-Buffering', 'no');
  return response;
}
