import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { and, eq, inArray, notInArray } from 'drizzle-orm';

import type { Database } from '../../db/client';
import { imports } from '../../db/schema';
import { ImportStatus, type ImportFixture } from '../contract';
import { readContactsFixture } from './fixtures';
import { maxConcurrentImports } from './config';

export class ImportCapacityError extends Error {}

/** Dispatch jobs from the imports table to local workers, up to the configured limit. */
export function createImportJobs(db: Database) {
  const workers = new Map<string, { child: ChildProcess; finished: Promise<void> }>();
  const starting = new Set<Promise<string>>();
  let dispatch = Promise.resolve();
  let closing = false;

  function spawnWorker(id: string, workerToken: string) {
    const child = spawn(
      process.execPath,
      [
        '--import',
        'tsx',
        fileURLToPath(new URL('./import-worker.ts', import.meta.url)),
        id,
        workerToken,
      ],
      { stdio: ['ignore', 'inherit', 'inherit', 'ipc'], env: process.env },
    );

    const finished = new Promise<void>((resolve) => {
      let settled = false;

      async function finish() {
        if (settled) return;
        settled = true;

        // During shutdown, leave unfinished jobs available for the next server.
        if (!closing) {
          await db
            .update(imports)
            .set({
              status: ImportStatus.Failed,
              workerToken: null,
              error: 'Import worker exited unexpectedly.',
              finishedAt: new Date(),
            })
            .where(and(eq(imports.id, id), eq(imports.workerToken, workerToken)))
            .catch((error: unknown) => console.error('Could not update the import:', error));
        }

        workers.delete(id);
        resolve();
        if (!closing) void schedule().catch(console.error);
      }

      child.once('error', (error) => {
        console.error('Could not start import worker:', error);
        void finish();
      });
      child.once('exit', () => void finish());
    });

    workers.set(id, { child, finished });
  }

  async function fillWorkerSlots() {
    while (!closing && workers.size < maxConcurrentImports) {
      const [job] = await db
        .select({ id: imports.id })
        .from(imports)
        .where(
          and(eq(imports.status, ImportStatus.Queued), notInArray(imports.id, [...workers.keys()])),
        )
        .orderBy(imports.createdAt, imports.id)
        .limit(1);

      if (!job || closing) return;

      const workerToken = randomUUID();
      const [claimed] = await db
        .update(imports)
        .set({ status: ImportStatus.Running, workerToken })
        .where(and(eq(imports.id, job.id), eq(imports.status, ImportStatus.Queued)))
        .returning({ id: imports.id });

      if (claimed && !closing) spawnWorker(claimed.id, workerToken);
    }
  }

  // Serialize dispatch so simultaneous requests cannot exceed the worker limit.
  function schedule() {
    dispatch = dispatch.then(fillWorkerSlots, fillWorkerSlots);
    return dispatch;
  }

  /** Queue jobs left running by the previous server. Paused imports wait for Resume. */
  async function recover() {
    await db
      .update(imports)
      .set({ status: ImportStatus.Queued, workerToken: null })
      .where(eq(imports.status, ImportStatus.Running));
    await schedule();
  }

  /** Record the import before starting a process so the job survives a restart. */
  function start(fixture: ImportFixture) {
    if (closing || workers.size + starting.size >= maxConcurrentImports) {
      throw new ImportCapacityError('No import worker slots are available. Try again shortly.');
    }

    const request = (async () => {
      const { filename, records } = await readContactsFixture(fixture);
      const [{ id }] = await db
        .insert(imports)
        .values({ filename, status: ImportStatus.Queued, totalRows: records.length })
        .returning({ id: imports.id });
      await schedule();
      return id;
    })();

    starting.add(request);
    void request.then(
      () => starting.delete(request),
      () => starting.delete(request),
    );
    return request;
  }

  /** Let the current batch finish, then release the worker while keeping its checkpoint. */
  async function pause(id: string) {
    const worker = workers.get(id);
    const [run] = await db
      .update(imports)
      .set({ status: ImportStatus.Paused, workerToken: null })
      .where(
        and(
          eq(imports.id, id),
          inArray(imports.status, [ImportStatus.Queued, ImportStatus.Running]),
        ),
      )
      .returning({ status: imports.status });

    if (run) worker?.child.kill('SIGTERM');
    return run?.status;
  }

  /** Queue the same import so a worker picks it up at its committed offset. */
  async function resume(id: string) {
    const [run] = await db
      .update(imports)
      .set({ status: ImportStatus.Queued })
      .where(and(eq(imports.id, id), eq(imports.status, ImportStatus.Paused)))
      .returning({ status: imports.status });

    if (run) await schedule();
    return run?.status;
  }

  /** Cancel a waiting job directly or let a running worker roll back its open batch. */
  async function cancel(id: string) {
    const [waiting] = await db
      .update(imports)
      .set({ status: ImportStatus.Cancelled, finishedAt: new Date() })
      .where(
        and(
          eq(imports.id, id),
          inArray(imports.status, [ImportStatus.Paused, ImportStatus.Queued]),
        ),
      )
      .returning({ status: imports.status });

    if (waiting) return waiting.status;

    const worker = workers.get(id);
    if (!worker) return;

    if (worker.child.connected) {
      await new Promise<void>((resolve) => worker.child.send({ type: 'cancel' }, () => resolve()));
    }

    await worker.finished;
    const [run] = await db
      .select({ status: imports.status })
      .from(imports)
      .where(eq(imports.id, id));

    return run?.status;
  }

  /** Stop local workers. The database keeps their checkpoints for the next startup. */
  async function stop() {
    closing = true;
    await Promise.allSettled([...starting, dispatch]);

    for (const { child } of workers.values()) child.kill('SIGTERM');
    await Promise.all([...workers.values()].map(({ finished }) => finished));
  }

  return { recover, start, pause, resume, cancel, stop };
}
