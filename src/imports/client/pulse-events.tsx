import type { CompletionEvent } from '../contract';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CodeReference } from '@/components/code-reference';
const labels = {
  insert: 'Entered Completed',
  update: 'Changed in Completed',
  delete: 'Left Completed',
};

/** Show imports entering, changing within, or leaving the Completed result. */
export function PulseEvents({ events }: { events: CompletionEvent[] }) {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-lg">3. Pulse reports changes to a query result</CardTitle>
          <CodeReference example="cdc" />
        </div>
        <CardDescription>
          Pulse emits an event when an import enters Completed, even when the write comes from
          another process. Use these callbacks to observe transitions without adding event
          publishing to every writer. This demo displays them below.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="h-48 overflow-y-auto [scrollbar-gutter:stable]">
          {events.length ? (
            <ul className="space-y-3">
              {events.map((event, index) => (
                <li
                  key={`${event.importId}-${event.receivedAt}-${index}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm"
                >
                  <span>
                    {event.filename}{' '}
                    <span className="text-xs text-muted-foreground">
                      · {event.importId.slice(0, 8)}
                    </span>
                  </span>
                  <Badge variant="outline">{labels[event.op]}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-4 text-sm text-muted-foreground">
              Complete an import to receive an event. Existing completed rows do not generate
              initial events.
            </p>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          Our demo keeps the last 8 events in memory and clears them on resync. Pulse streams
          changes without an initial snapshot or durable replay of changes missed during an outage.
        </p>
      </CardContent>
    </Card>
  );
}
