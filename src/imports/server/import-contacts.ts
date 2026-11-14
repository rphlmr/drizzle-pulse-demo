import { and, eq } from 'drizzle-orm';

import type { Database } from '../../db/client';
import { contacts, imports } from '../../db/schema';
import { ImportStatus } from '../contract';
import { InvalidContactError, validateContacts } from './contacts';

interface ContactImportOptions {
  db: Database;
  importId: string;
  workerToken: string;
  totalRows: number;
  processedRows: number;
  batches: AsyncIterable<unknown[]>;
  signal: AbortSignal;
}

/**
 * Write batches starting at the run's last committed offset.
 * Each transaction commits the contacts and their progress together. Only the worker holding
 * the current token can write a batch.
 */
export async function importContacts({
  db,
  importId,
  workerToken,
  totalRows,
  processedRows,
  batches,
  signal,
}: ContactImportOptions) {
  try {
    for await (const records of batches) {
      signal.throwIfAborted();

      const batch = validateContacts({ records, processedRows });
      const nextProcessedRows = processedRows + batch.length;
      const completed = nextProcessedRows === totalRows;

      // Data and progress commit together. An exception rolls back both, so
      // readers never observe progress for rows that were rolled back.
      const committed = await db.transaction(async (tx) => {
        signal.throwIfAborted();

        const [updated] = await tx
          .update(imports)
          .set({
            processedRows: nextProcessedRows,
            status: completed ? ImportStatus.Completed : ImportStatus.Running,
            workerToken: completed ? null : workerToken,
            finishedAt: completed ? new Date() : null,
          })
          .where(and(eq(imports.id, importId), eq(imports.workerToken, workerToken)))
          .returning({ id: imports.id });

        if (!updated) return false;
        signal.throwIfAborted();
        await tx.insert(contacts).values(batch.map((contact) => ({ ...contact, importId })));
        signal.throwIfAborted();
        return true;
      });

      if (!committed) return;
      processedRows = nextProcessedRows;
    }
  } catch (cause) {
    const cancelled = signal.aborted && signal.reason === ImportStatus.Cancelled;

    // Shutdown leaves the checkpoint available for the next worker.
    if (signal.aborted && !cancelled) return;
    if (!cancelled) console.error('Import failed:', cause);

    const failureMessage =
      cause instanceof InvalidContactError
        ? cause.message
        : 'Import failed. Check the server logs.';

    // Record the outcome after the current batch has rolled back. An already
    // completed import must not be overwritten by a late cancellation.
    await db
      .update(imports)
      .set({
        status: cancelled ? ImportStatus.Cancelled : ImportStatus.Failed,
        workerToken: null,
        finishedAt: new Date(),
        error: cancelled ? null : failureMessage,
      })
      .where(and(eq(imports.id, importId), eq(imports.workerToken, workerToken)));
  }
}
