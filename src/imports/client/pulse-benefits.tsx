import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

/** Explain the application need before introducing Pulse's APIs. */
export function PulseBenefits() {
  return (
    <Card>
      <CardHeader>
        <Badge variant="secondary" className="w-fit">
          Why Pulse?
        </Badge>
        <CardTitle className="text-lg">“Keep this database query up to date.”</CardTitle>
        <CardDescription>
          Import progress, open orders or a support queue: you need current rows when Postgres
          changes, including writes made by other services or manual SQL.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <section className="space-y-3 rounded-md border p-4">
            <h3 className="text-sm font-semibold">Without Pulse</h3>
            <p className="text-sm text-muted-foreground">
              Poll the database, or make each writer publish changes. To keep a live result in
              memory, also write its filtering, membership updates and reconnect/resync logic.
            </p>
          </section>
          <section className="space-y-3 rounded-md border p-4">
            <h3 className="text-sm font-semibold">With Pulse</h3>
            <p className="text-sm text-muted-foreground">
              Define the rows once. Pulse loads them, follows Postgres commits and maintains the
              live result. Use onChange for row updates and recovered baselines.
            </p>
          </section>
        </div>
        <p className="text-sm text-muted-foreground">
          <strong className="text-foreground">In this demo:</strong> our worker only writes rows.
          Pulse detects and maintains their server-side query results. Our SSE endpoint sends those
          results to the browser.
        </p>
      </CardContent>
    </Card>
  );
}
