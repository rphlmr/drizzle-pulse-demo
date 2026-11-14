import { eq } from 'drizzle-orm';
import { setTimeout as delay } from 'node:timers/promises';
import { z } from 'zod';

import { connectDatabase } from '../../db/client';
import { imports } from '../../db/schema';
import { importFixtures, ImportStatus } from '../contract';
import { importContacts } from './import-contacts';
import { fixtureFilenames, readContactsFixture } from './fixtures';

const importId = z.uuid().parse(process.argv[2]);
const workerToken = z.uuid().parse(process.argv[3]);
const CancelMessageSchema = z.object({ type: z.literal('cancel') });
const abort = new AbortController();
const { db, pool } = connectDatabase();

process.on('message', (message: unknown) => {
  if (CancelMessageSchema.safeParse(message).success) {
    abort.abort(ImportStatus.Cancelled);
  }
});

process.on('SIGTERM', () => abort.abort('interrupted'));
process.on('SIGINT', () => abort.abort('interrupted'));
process.on('disconnect', () => abort.abort('interrupted'));

/** Slow a bundled fixture so that the Pulse demo's updates are visible. */
async function* createDemoBatches(records: unknown[], processedRows: number) {
  const batchSize = 5;
  const delayMs = Number(process.env.DEMO_BATCH_DELAY_MS ?? 250);

  if (!Number.isFinite(delayMs) || delayMs < 0 || delayMs > 5_000) {
    throw new Error('DEMO_BATCH_DELAY_MS must be between 0 and 5000.');
  }

  for (let offset = processedRows; offset < records.length; offset += batchSize) {
    await delay(delayMs, undefined, { signal: abort.signal });

    yield records.slice(offset, offset + batchSize);
  }
}

try {
  const [run] = await db.select().from(imports).where(eq(imports.id, importId));
  if (run?.status === ImportStatus.Running && run.workerToken === workerToken) {
    // The bundled filename identifies the same source file after a process restart.
    const fixture = importFixtures.find((key) => fixtureFilenames[key] === run.filename);
    if (!fixture) throw new Error('The original CSV could not be found.');

    const { records } = await readContactsFixture(fixture);
    if (records.length !== run.totalRows) throw new Error('The source CSV changed.');

    await importContacts({
      db,
      importId,
      workerToken,
      processedRows: run.processedRows,
      totalRows: run.totalRows,
      batches: createDemoBatches(records, run.processedRows),
      signal: abort.signal,
    });
  }
} finally {
  await pool.end();

  if (process.connected) {
    process.disconnect?.();
  }
}
