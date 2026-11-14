# Follow a CSV import with Drizzle Pulse

Start an import in one tab and watch its progress in both. The worker writes contacts and progress to PostgreSQL. Drizzle Pulse keeps the matching import rows in memory as transactions commit, and the server sends snapshots to the browser over server-sent events (SSE). A change made directly in PostgreSQL can update the same dashboard.

The demo uses **Drizzle ORM and Kit `1.0.0-rc.6`** and **Drizzle Pulse `0.5.0`**.

## Run locally

You need Node.js 24+, pnpm 12+, and Docker with Compose. Compose runs PostgreSQL with `wal_level=logical`, which Pulse needs to read the database's change stream.

Keep your existing `.env` if you already have one. Start with an empty demo database if you ran an earlier version of this POC. The current migration is a single initial schema.

```sh
pnpm install --frozen-lockfile
test -f .env || cp .env.example .env
pnpm run init
pnpm dev
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173) and click **Import demo file**. It imports 120 synthetic contacts from the bundled CSV. Use **View code** to read the source behind each example.

| Try it                                                | What to look for                                                                                                                             |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Open a second tab while the import is running.        | Both tabs receive the current progress, including a tab opened after the import started.                                                     |
| Select **Running** and let the import finish.         | The row leaves the **Running** view and appears in **Completed**.                                                                            |
| Click **Simulate Pulse disconnect** during an import. | The worker keeps writing. Pulse reconnects and reloads the live collection, and the dashboard shows the recovered state.                     |
| Watch the activity feed when an import finishes.      | The server receives a change data capture (CDC) event and shows that the row entered **Completed**.                                          |
| Watch the synchronization measurement.                | It shows the delay from the PostgreSQL commit to Pulse applying the change. Browser rendering and SSE delivery are outside that measurement. |

Run `pnpm db:studio` in another terminal and open [Drizzle Studio](https://local.drizzle.studio). The `imports` table holds each run's status and progress. The `contacts` table holds the rows it wrote. Edit a completed import's `filename` in Studio and watch both tabs update.

To serve the built app, run `pnpm build` and then `pnpm start`. Open [http://127.0.0.1:3001](http://127.0.0.1:3001). Stop the app with Ctrl+C. `pnpm db:down` stops PostgreSQL and keeps its volume. If port `54329` is in use, change the Compose host port and `DATABASE_URL` together.

## Follow an import in the code

![A worker commits contacts and progress to PostgreSQL. Pulse reads the initial rows and follows changes through the WAL. The Hono server sends state to the browser over SSE.](docs/architecture.svg)

1. **Start a run.** [`server/index.ts`](src/server/index.ts) handles `POST /api/imports`. It calls [`import-jobs.ts`](src/imports/server/import-jobs.ts) to record the run and start a worker.
2. **Commit a batch.** [`imports/server/import-contacts.ts`](src/imports/server/import-contacts.ts) inserts the contacts and updates `processedRows` in the same transaction. If either write fails, the whole batch rolls back.
3. **Read the current rows.** [`pulse/runtime.ts`](src/pulse/runtime.ts) opens one live collection shared across browser tabs. After PostgreSQL commits a batch, Pulse reads the change from the write-ahead log (WAL) and updates the row in that collection.
4. **Send a snapshot.** [`imports/server/import-events.ts`](src/imports/server/import-events.ts) calls `list()` to read the current rows from memory. It applies the tab's status filter and sends the latest ten matches as JSON over SSE. [`imports/client/use-imports.ts`](src/imports/client/use-imports.ts) receives that JSON and React displays the new progress.

All application code lives in `src/`. The root component is [`app.tsx`](src/app.tsx). Inside `imports/`, `client/` contains the React UI and `server/` contains the worker, job management, and SSE. They share `imports/contract.ts`. The Pulse queries live in `pulse/`, the Hono routes in `server/`, and the schema in `db/`. Reusable UI lives in `components/`.

The [schema](src/db/schema.ts) stores the status as text. A PostgreSQL CHECK constraint enforces the values from [ImportStatus](src/imports/contract.ts).

### Where Pulse fits

- [`queries.ts`](src/pulse/queries.ts) defines the live imports query and the CDC query with a status argument.
- The live collection holds all demo imports in memory. To react to individual changes, the **Completed** feed subscribes to a separate CDC query with a status argument. The runtime also records commit-to-apply latency from Pulse telemetry.

In Pulse `0.5.0`, `pulse(imports).query()` defines the unfiltered query. A PostgreSQL `UPDATE` stays an `update` event. The feed uses the matched old and new rows to label entries and exits in **Completed**.

After a replication reconnect, Pulse `0.5.0` calls `onChange()` with the recovered rows and an empty `events` array. The demo forwards those rows and clears its eight-event activity feed. The recovered snapshot gives you current state. Keep a separate durable history if your application needs every change from an outage.

## Pause, resume, or restart an import

**Import invalid CSV** runs a fixture with an invalid email. The worker records the validation error in `imports`. **Cancel** signals the worker to stop at a cancellation check. If it throws during a transaction, that batch and its progress roll back. Contacts in earlier committed batches stay in the database. If the final batch has already committed, the run stays completed.

The worker limit defaults to four. Change `MAX_CONCURRENT_IMPORTS` in `.env` to try it. Set `DEMO_BATCH_DELAY_MS=0` to remove the demo pause between batches, then restart the app. **Pause** lets the current batch finish and frees the worker. **Resume** puts the same import back in the queue. Its worker opens the same bundled CSV and skips the first `processedRows` contacts, because those contacts and their progress were committed together.

Restart the server while an import is running to see it pick up from the last committed batch. Startup queues previously running imports and dispatches queued jobs up to the worker limit. A paused import waits for **Resume**. Run one web server against the demo database and keep the bundled CSVs unchanged while a job is pending. Pulse follows the committed status and progress in PostgreSQL.

## Adapt the example

- Edit [`src/db/schema.ts`](src/db/schema.ts), run `pnpm db:generate`, then review the SQL before running `pnpm db:migrate` with the app stopped.
- Keep the worker's [transaction logic](src/imports/server/import-contacts.ts) separate from delivery to browsers. Your job runner can call it with batches and an `AbortSignal`. Pulse observes the writes through PostgreSQL.
- The demo runs on loopback with a local superuser and synthetic data. To use real data, scope queries with authenticated server-side arguments. A reconnect reads through Pulse's own connection, so scope the query itself as well as any session-level RLS. See [Pulse server setup](https://orm.drizzle.team/docs/realtime-server-setup) for provisioning and runtime roles.

For coding agents, the [Drizzle skill](.agents/skills/drizzle/) ships with the example. Refresh it with `pnpm exec drizzle-kit skills`. To enable the local Codex MCP server, copy [`.codex/config.toml.example`](.codex/config.toml.example) to `.codex/config.toml`, set `cwd` to the absolute project path, and start a new session in the trusted project. Use `/mcp` to check the connection.

See the [Pulse overview](https://orm.drizzle.team/docs/realtime-overview) and [query guide](https://orm.drizzle.team/docs/realtime-queries). Check examples against the pinned version when copying APIs from the live docs.
