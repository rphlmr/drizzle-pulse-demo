import { createRuntime } from 'drizzle-pulse/embedded';

import type { connectDatabase } from '../db/client';
import { ImportStatus } from '../imports/contract';
import { allImports, completionEvents } from './queries';

interface CompletionEvent {
  op: 'insert' | 'update' | 'delete';
  importId: string;
  filename: string;
  receivedAt: Date;
}

/**
 * Start one Pulse runtime for the web server and load the shared live collection.
 * Pulse reads the initial rows through Drizzle, then follows PostgreSQL commits through logical
 * replication. Call this once at startup and await runtime.stop() during shutdown.
 *
 * @param slotName - Replication slot prefix unique to this server process.
 * @param onChange - Called when the rows, recovery state, or Completed activity feed change.
 * @returns The runtime, current import collection, replication health, and recent activity.
 */
export async function startImportPulse(
  { db, databaseUrl }: Pick<ReturnType<typeof connectDatabase>, 'db' | 'databaseUrl'>,
  slotName: string,
  onChange: () => void,
) {
  const recentEvents: CompletionEvent[] = [];
  const health = {
    failed: false,
    resyncCount: 0,
    lastResyncedAt: null as Date | null,
    syncLatencyMs: null as number | null,
  };

  const runtime = createRuntime({
    queries: { allImports, completionEvents },
    databaseUrl,
    sourceDb: db,
    wal: { publicationName: 'imports_demo', slotName },
    telemetry(event) {
      if (event.op !== 'rebaseline') {
        // Both timestamps are in microseconds in Pulse 0.5.0.
        health.syncLatencyMs = (event.appliedAt - event.committedAt) / 1000;
      }
    },
  });

  try {
    await runtime.start();
    const imports = await runtime.client.allImports();

    imports.onChange(({ events }) => {
      // Pulse 0.5.0 sends the recovered baseline with an empty event list.
      if (events.length === 0) {
        recentEvents.length = 0;
        health.failed = false;
        health.resyncCount++;
        health.lastResyncedAt = new Date();
      }
      onChange();
    });

    imports.onError((error) => {
      console.error('Pulse collection failed:', error);
      health.failed = true;
      onChange();
    });

    runtime.events.completionEvents({ status: ImportStatus.Completed }, (event) => {
      // Pulse preserves the SQL operation. Interpret updates by result membership.
      const leaving = event.op === 'delete' || (event.op === 'update' && !event.matchesNew);
      const { id, filename } = leaving ? event.old_row : event.row;
      if (typeof id !== 'string' || typeof filename !== 'string') return;

      const op = leaving
        ? 'delete'
        : event.op === 'update' && typeof event.old_row.id === 'string'
          ? 'update'
          : 'insert';

      recentEvents.unshift({ op, importId: id, filename, receivedAt: new Date() });
      recentEvents.splice(8);
      onChange();
    });

    return { runtime, imports, health, recentEvents };
  } catch (cause) {
    await runtime.stop();
    throw cause;
  }
}
