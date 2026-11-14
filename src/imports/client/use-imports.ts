import { useEffect, useState } from 'react';

import type { ImportFilter, ImportSnapshot } from '../contract';

/**
 * Open an EventSource for the selected status and close it when the filter changes or the UI unmounts.
 * The ready flag tells the caller when the current filter has received its first snapshot.
 */
export function useImports(filter: ImportFilter) {
  const [data, setData] = useState<{ filter: ImportFilter; snapshot: ImportSnapshot } | null>(null);
  const [connection, setConnection] = useState<'connecting' | 'live' | 'reconnecting'>(
    'connecting',
  );

  useEffect(() => {
    const events = new EventSource(`/api/events?status=${filter}`);

    events.addEventListener('imports', (event: MessageEvent<string>) => {
      setData({ filter, snapshot: JSON.parse(event.data) as ImportSnapshot });
      setConnection('live');
    });
    events.onerror = () => setConnection('reconnecting');

    return () => events.close();
  }, [filter]);

  // A filter change only reloads the query's rows. Keep global totals, health
  // and events visible while the next query loads, without showing old rows
  // under the new filter.
  return {
    snapshot: data?.snapshot ?? null,
    connection,
    ready: data !== null && data.filter === filter,
  };
}
