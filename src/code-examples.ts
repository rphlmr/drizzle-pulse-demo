// This allowlist is shared by the code viewer and its read-only HTTP endpoint.
// Never serve an arbitrary user-provided filesystem path.
export const examples = {
  import: {
    title: 'Demo application: write data and progress',
    why: 'This is the application use case: transactional contact writes and progress. The Hono server launches the worker. The worker loads the bundled CSV and adds a short demo pause between batches. Pulse’s contribution is downstream: it detects committed progress changes and maintains live query results, so the worker does not publish frontend events.',
    files: [
      'src/imports/server/import-contacts.ts',
      'src/imports/server/contacts.ts',
      'src/db/schema.ts',
    ],
  },
  cancellation: {
    title: 'Demo application: cancel a worker',
    why: 'Cancellation and rollback are application/Postgres responsibilities. The demo signals the worker and commits its final status; Pulse observes that committed status. Earlier batches remain, and completion can win a race with cancellation. Pulse neither cancels nor resumes jobs.',
    files: [
      'src/imports/server/import-contacts.ts',
      'src/imports/server/import-jobs.ts',
      'src/imports/server/import-worker.ts',
    ],
  },
  concurrency: {
    title: 'Demo application: limit worker processes',
    why: 'Protect application resources with a configurable process limit. This is application code; Pulse observes the results and does not schedule jobs.',
    files: ['src/imports/server/config.ts', 'src/imports/server/import-jobs.ts'],
  },
  collection: {
    title: 'Pulse: maintain a live query result',
    why: 'Use this when an operations screen or in-memory list must follow Postgres changes. Pulse replaces a repeated SQL polling loop or custom change-detection/state-maintenance code: load a baseline, maintain matching rows and reload after reconnect. The SSE code in src/imports/server/ sends snapshots of those rows to browsers.',
    files: ['src/pulse/queries.ts', 'src/pulse/runtime.ts'],
  },
  cdc: {
    title: 'Pulse: observe changes without a live collection',
    why: 'Use a CDC stream to observe row transitions, including writes made outside your service. The feed subscribes to the Completed status through a Pulse query argument. Our demo renders an activity feed; delivery to other systems, idempotency and durable work remain application responsibilities.',
    files: ['src/pulse/queries.ts', 'src/pulse/runtime.ts'],
  },
  recovery: {
    title: 'Pulse: reconnect and restore query state',
    why: 'Pulse automatically retries its replication connection and rebuilds live collection state, then calls onChange with an empty events array. The application does not call start again. If retries are exhausted, onFatalError reports terminal failure. Our demo forwards this baseline over SSE. The disconnect button is our fault-injection code; this recovery neither restarts nor resumes application jobs.',
    files: ['src/pulse/runtime.ts'],
  },
  telemetry: {
    title: 'Pulse: measure commit-to-Pulse delay',
    why: 'Useful when investigating a stale dashboard: measure when Pulse applied a commit. This excludes browser/network delay and depends on synchronized server clocks.',
    files: ['src/pulse/runtime.ts'],
  },
} as const;

export type ExampleId = keyof typeof examples;
