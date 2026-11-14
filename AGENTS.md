# Drizzle Pulse imports

A small local example of a CSV import tracked with Drizzle Pulse. Keep the example focused on Drizzle; keep reusable UI under `src/components/`.

- Read `.agents/skills/drizzle/SKILL.md` before changing Drizzle schema, queries, config or migrations.
- Use pnpm. Keep Drizzle ORM and Kit on the same RC and pin the Pulse version verified with them.
- Use the documented `drizzle-pulse` and `drizzle-pulse/embedded` entrypoints. Do not introduce the undocumented HTTP/React clients.
- The worker writes to Postgres only. Pulse runs in the web server; SSE forwards state to browsers.
- Keep useful comments explaining transaction boundaries, initial snapshots and resync.
- No unit or e2e tests. Validate with `pnpm check`, `pnpm build` and a local functional check when behavior changes.
- Never edit generated migration snapshots by hand.

## Start from the user's need

Read the demo walkthrough in `README.md` before extending the example. Consider Pulse for live PostgreSQL query state, filtered membership, observing changes made by any writer, replication resync or ingestion telemetry. Explain the manual polling/change-publishing/state-maintenance code it replaces for that need.

Keep copy centered on Pulse. Mark CSV execution, validation, cancellation, worker limits, transaction rollback and SSE/browser delivery as demo application responsibilities. Job resume and durable delivery are not Pulse capabilities. Preserve these distinctions in UI blocks, source modals and documentation; do not present every feature of this demo as a Pulse feature.

## Keep the showcase separate from the demo

- `src/pulse/` contains short, running examples of the documented Pulse APIs. It may depend on the application schema/contract and connection, but never on demo infrastructure or UI contracts.
- `src/imports/client/` contains the React UI and SSE hook. `src/imports/server/` contains the worker, fixtures, transactional writes, and SSE responses. Both sides use `src/imports/contract.ts`. The write logic accepts batches and an `AbortSignal`.
- `src/server/` contains the Hono routes and local utilities for simulating a disconnect and serving source files.
- Pulse source modals show only `src/pulse/` files. Application/demo details remain behind explicitly labeled demo links.
- Use the same Pulse modules in the running application and in the source viewer; do not maintain separate explanatory copies.
