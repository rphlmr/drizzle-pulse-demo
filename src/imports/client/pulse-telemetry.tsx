import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CodeReference } from '@/components/code-reference';

/** Show how long a PostgreSQL commit took to reach the live Pulse collection. */
export function PulseTelemetry({ latency }: { latency: number | null }) {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-lg">4. Pulse measures when changes are applied</CardTitle>
          <CodeReference example="telemetry" />
        </div>
        <CardDescription>
          Pulse provides commit and application timestamps for its change batches. Our UI formats
          their difference in milliseconds, so you can investigate database-to-Pulse delay.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <p className="flex h-16 items-center text-2xl font-semibold tabular-nums">
          {latency === null ? 'Waiting for a commit…' : `${latency.toFixed(1)} ms`}
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          Latest batch, not an average. Excludes SSE and browser rendering; server clock differences
          can skew this measurement.
        </p>
      </CardContent>
    </Card>
  );
}
