import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { z } from 'zod';

import { connectDatabase } from '../db/client';
import { importActions } from '../imports/contract';
import { createImportJobs, ImportCapacityError } from '../imports/server/import-jobs';
import { startImportPulse } from '../pulse/runtime';
import { disconnectReplication } from './disconnect';
import { importSnapshot, streamImportUpdates } from '../imports/server/import-events';
import { statusSchema } from '../pulse/queries';
import { sourceFiles } from './source';
import { ImportFixtureSchema } from '../imports/server/fixtures';

const database = connectDatabase();

const importListeners = new Set<() => void>();

function notifyImportListeners() {
  for (const listener of importListeners) listener();
}

// All SSE clients read the same Pulse collection.
const slotName = `imports_demo_${process.pid}`;
const pulse = await startImportPulse(database, slotName, notifyImportListeners);
const importJobs = createImportJobs(database.db);
await importJobs.recover();

const app = new Hono();
const closeStreams = new Set<() => void>();
let stopping = false;
let recoveringFrom: number | undefined;

app.use('*', async (c, next) => {
  if (stopping) {
    c.header('Cache-Control', 'no-store');
    return c.json({ error: 'Server is shutting down.' }, 503);
  }

  // Vite preserves the browser's Host when proxying requests in development.
  const origin = c.req.header('Origin');
  if (c.req.method === 'POST' && origin && URL.parse(origin)?.host !== c.req.header('Host')) {
    c.header('Cache-Control', 'no-store');
    return c.json({ error: 'Cross-origin requests are not allowed.' }, 403);
  }

  await next();

  if (c.res.headers.get('Content-Type')?.startsWith('application/json')) {
    c.header('Cache-Control', 'no-store');
  }
});

app.get('/api/source/:id', async (c) => {
  const files = await sourceFiles(c.req.param('id'));
  return files ? c.json(files) : c.json({ error: 'Example not found.' }, 404);
});

app.post('/api/pulse/disconnect', async (c) => {
  const { health } = pulse;
  if (health.failed || recoveringFrom === health.resyncCount) {
    return c.json({ error: 'Pulse is already recovering.' }, 409);
  }

  // This demo button closes the replication session. A new baseline confirms recovery.
  recoveringFrom = health.resyncCount;
  notifyImportListeners();

  try {
    await disconnectReplication(database.db, slotName);
    return c.json({ status: 'reconnecting' }, 202);
  } catch (cause) {
    recoveringFrom = undefined;
    notifyImportListeners();
    throw cause;
  }
});

app.get('/api/events', (c) => {
  // Hono also routes HEAD through GET handlers. Only GET opens a subscription.
  if (c.req.method !== 'GET') {
    return c.json({ error: 'Route not found.' }, 404);
  }

  const requested = c.req.query('status') ?? 'all';
  const parsed = statusSchema.safeParse(requested);

  if (requested !== 'all' && !parsed.success) {
    return c.json({ error: 'Unknown status filter.' }, 400);
  }

  const filter = parsed.success ? parsed.data : 'all';
  return streamImportUpdates(
    c,
    () => importSnapshot(pulse, filter, recoveringFrom === pulse.health.resyncCount),
    importListeners,
    closeStreams,
  );
});

app.post('/api/imports/:id/:action', async (c) => {
  const action = z.enum(importActions).safeParse(c.req.param('action'));
  if (!action.success) return c.json({ error: 'Route not found.' }, 404);

  const importId = z.uuid().safeParse(c.req.param('id'));

  if (!importId.success) {
    return c.json({ error: 'Expected a valid import UUID.' }, 400);
  }

  const status = await importJobs[action.data](importId.data);

  return status
    ? c.json({ status })
    : c.json({ error: 'This action is unavailable for the current import status.' }, 409);
});

app.post('/api/imports', async (c) => {
  const fixture = ImportFixtureSchema.safeParse(c.req.query('fixture') ?? 'valid');

  if (!fixture.success) {
    return c.json({ error: 'Unknown import fixture. Choose valid or invalid.' }, 400);
  }

  const id = await importJobs.start(fixture.data);
  return c.json({ id }, 202);
});

app.all('/api/*', (c) => c.json({ error: 'Route not found.' }, 404));
const staticRoot = fileURLToPath(new URL('../../dist', import.meta.url));
if (existsSync(staticRoot)) {
  app.get('*', serveStatic({ root: staticRoot }));
}
app.all('*', (c) =>
  c.req.method === 'GET'
    ? c.json({ error: 'File not found. Run pnpm build, or use the pnpm dev URL.' }, 404)
    : c.json({ error: 'Method not allowed.' }, 405),
);

app.onError((error, c) => {
  console.error(error);
  return error instanceof ImportCapacityError
    ? c.json({ error: error.message }, 429)
    : c.json({ error: 'Request failed. Check the server logs.' }, 500);
});

async function shutdown(exitCode = 0) {
  if (stopping) {
    return;
  }

  stopping = true;
  process.exitCode = exitCode;

  const deadline = setTimeout(() => process.exit(1), 10000);

  deadline.unref();
  server.close();

  for (const closeStream of closeStreams) {
    closeStream();
  }

  await importJobs.stop();

  // Pulse owns its replication and admin connections. The application owns its SQL pool.
  await pulse.runtime.stop();
  await database.pool.end();
  clearTimeout(deadline);
}

const stop = (code = 0) => {
  void shutdown(code).catch((error) => {
    console.error(error);
    process.exit(1);
  });
};

pulse.runtime.onFatalError((error) => {
  console.error('Pulse replication failed:', error);
  stop(1);
});

process.on('SIGTERM', () => stop());

process.on('SIGINT', () => stop());

const port = Number(process.env.PORT ?? 3001);
const hostname = '127.0.0.1';
const server = serve({ fetch: app.fetch, port, hostname }, (address) => {
  console.log(`Drizzle Pulse imports: http://${hostname}:${address.port}`);
});

server.on('error', (error) => {
  console.error(error);
  stop(1);
});
