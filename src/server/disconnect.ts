import { sql } from 'drizzle-orm';

import type { Database } from '../db/client';

/**
 * Simulate a disconnect by terminating this server's temporary replication session.
 * The worker keeps writing through its SQL connection. Pulse handles the reconnect.
 * @throws If there is no active replication session for the given slot prefix.
 */
export async function disconnectReplication(db: Database, slotPrefix: string) {
  const result = await db.execute<{ terminated: boolean }>(sql`
    select pg_terminate_backend(active_pid) as terminated
    from pg_replication_slots
    where slot_type = 'logical'
      and database = current_database()
      and starts_with(slot_name, ${`${slotPrefix}_`})
      and active_pid is not null
  `);

  if (!result.rows.some((row) => row.terminated)) {
    throw new Error('No active replication session was found.');
  }
}
