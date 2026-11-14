import { useCallback, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';

import type { PendingImportAction } from '@/imports/client/import-actions';
import type { ImportAction, ImportFilter, ImportFixture } from '@/imports/contract';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Toaster } from '@/components/ui/sonner';
import { ImportFile, type ImportNotice } from '@/imports/client/import-file';
import { PulseBenefits } from '@/imports/client/pulse-benefits';
import { LiveImports } from '@/imports/client/live-imports';
import { ImportProgressToast } from '@/imports/client/import-progress-toast';
import { PulseRecovery } from '@/imports/client/pulse-recovery';
import { PulseEvents } from '@/imports/client/pulse-events';
import { PulseTelemetry } from '@/imports/client/pulse-telemetry';
import { useImports } from '@/imports/client/use-imports';
import { CodeReference } from '@/components/code-reference';
import { ThemeToggle } from '@/components/theme-toggle';

/** Render the import screen and connect its actions to the Hono API. */
export default function App() {
  const [filter, setFilter] = useState<ImportFilter>('all');
  const { snapshot, connection, ready } = useImports(filter);
  const [starting, setStarting] = useState<ImportFixture | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingImportAction>(null);
  const [error, setError] = useState<string | null>(null);

  const request = useCallback(async (path: string, setBusy: (busy: boolean) => void) => {
    setBusy(true);
    setError(null);

    try {
      const response = await fetch(path, { method: 'POST' });
      const body = (await response.json()) as { error?: string };

      if (!response.ok) {
        throw new Error(body.error ?? 'Request failed.');
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Request failed.');
    } finally {
      setBusy(false);
    }
  }, []);

  const handleImportAction = useCallback(
    (id: string, action: ImportAction) =>
      void request(`/api/imports/${id}/${action}`, (busy) =>
        setPendingAction(busy ? { id, action } : null),
      ),
    [request],
  );

  const available = snapshot !== null && connection === 'live';
  const atCapacity = !!snapshot && snapshot.summary.active >= snapshot.maxConcurrentImports;
  const importNotice: ImportNotice | null = error
    ? { message: error, tone: 'error' }
    : connection === 'reconnecting'
      ? {
          message: 'Browser connection lost. Current state will reload when it returns.',
          tone: 'info',
        }
      : atCapacity
        ? {
            message: `All ${snapshot.maxConcurrentImports} worker slots are busy. Start another when one finishes.`,
            tone: 'info',
          }
        : null;

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-5">
          <a href="/" className="flex items-center gap-2 text-sm font-semibold">
            <span className="text-lg" aria-hidden>
              🌧️
            </span>{' '}
            Drizzle Pulse{' '}
            <span className="hidden font-normal text-muted-foreground sm:inline">
              / Live imports
            </span>
          </a>
          <div className="flex shrink-0 items-center gap-2">
            <Badge variant="outline">Preview</Badge>
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl space-y-6 px-6 py-12">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">
              Keep Postgres query results live with Pulse.
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Follow database changes without building your own change-detection and live-query
              state. The import controls below only generate data for the demonstration.
            </p>
          </div>
          <Badge variant="outline" role="status">
            {!available
              ? 'Connecting to dashboard…'
              : snapshot?.health.status === 'reconnecting'
                ? 'Pulse reconnecting…'
                : snapshot?.health.status === 'failed'
                  ? 'Pulse failed'
                  : 'Live updates'}
          </Badge>
        </div>
        <PulseBenefits />
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">
            Current state · read from a Pulse live collection
          </p>
          <CodeReference example="collection" />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            ['Contacts imported', snapshot?.summary.imported],
            ['Running imports', snapshot?.summary.active],
            ['Completed imports', snapshot?.summary.completed],
          ].map(([label, value]) => (
            <Card key={label}>
              <CardHeader className="pb-2">
                <CardDescription>{label}</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-semibold tabular-nums">
                  {value === undefined ? '—' : Number(value).toLocaleString()}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
        <ImportFile
          starting={starting}
          disabled={!available || atCapacity}
          limit={snapshot?.maxConcurrentImports ?? null}
          notice={importNotice}
          onImport={(fixture) =>
            void request(`/api/imports?fixture=${fixture}`, (busy) =>
              setStarting(busy ? fixture : null),
            )
          }
        />
        <LiveImports
          runs={snapshot?.runs ?? []}
          filter={filter}
          ready={ready}
          onFilter={setFilter}
          pendingAction={pendingAction}
          onAction={handleImportAction}
        />
        <PulseRecovery
          health={snapshot?.health}
          busy={disconnecting || !available}
          onDisconnect={() => void request('/api/pulse/disconnect', setDisconnecting)}
        />
        <PulseEvents events={snapshot?.events ?? []} />
        <PulseTelemetry latency={snapshot?.health.syncLatencyMs ?? null} />
        <footer className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
          <p>Drizzle ORM + Pulse · Node.js SSE</p>
          <a
            className="inline-flex items-center gap-1 hover:text-foreground"
            href="https://orm.drizzle.team/docs/realtime-overview"
            target="_blank"
            rel="noreferrer"
          >
            Read the Pulse docs <ArrowUpRight className="size-3" aria-hidden />
          </a>
        </footer>
      </main>
      <Toaster />
      <ImportProgressToast
        activity={snapshot?.activity}
        pendingAction={pendingAction}
        onAction={handleImportAction}
      />
    </div>
  );
}
