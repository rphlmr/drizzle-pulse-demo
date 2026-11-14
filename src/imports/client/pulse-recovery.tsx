import { Unplug } from 'lucide-react';

import type { PulseHealth } from '../contract';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CodeReference } from '@/components/code-reference';

/** Show the current replication state and let the reader simulate a disconnect. */
export function PulseRecovery({
  health,
  busy,
  onDisconnect,
}: {
  health: PulseHealth | undefined;
  busy: boolean;
  onDisconnect: () => void;
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-lg">
            2. Pulse restores query state after a disconnect
          </CardTitle>
          <CodeReference example="recovery" />
        </div>
        <CardDescription>
          Our button cuts only the replication connection. Pulse automatically reconnects and
          reloads its query results; our SSE handler forwards the recovered state to the UI. This
          recovers data synchronization, not an interrupted job.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            onClick={onDisconnect}
            disabled={!health || busy || health.status !== 'live'}
          >
            <Unplug aria-hidden />
            Simulate Pulse disconnect
          </Button>
          <Badge variant="secondary" role="status">
            {health?.status === 'reconnecting'
              ? 'Pulse reconnecting…'
              : health?.status === 'failed'
                ? 'Pulse failed'
                : health
                  ? 'Pulse connected'
                  : 'Connecting…'}
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground" role="status">
          {health?.status === 'reconnecting'
            ? 'The displayed rows may be stale until Pulse finishes reloading them. Postgres and the workers are still running.'
            : health?.lastResyncedAt
              ? `State recovered at ${new Date(health.lastResyncedAt).toLocaleTimeString()} · ${health.resyncCount} resync(s) since startup.`
              : 'Only the replication session is closed. Pulse confirms recovery when it delivers the new baseline.'}
        </p>
      </CardContent>
    </Card>
  );
}
