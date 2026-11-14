import { createPool, drizzle } from 'drizzle-orm/postgres';

/**
 * Create a Drizzle database and its PostgreSQL pool using DATABASE_URL.
 * Close the pool when the caller shuts down.
 * @throws If DATABASE_URL is missing.
 */
export function connectDatabase() {
  const url = process.env.DATABASE_URL;

  if (!url) {
    throw new Error('DATABASE_URL is missing. Copy .env.example to .env first.');
  }

  const pool = createPool(url);
  const db = drizzle({ client: pool });

  return { db, pool, databaseUrl: url };
}

export type Database = ReturnType<typeof connectDatabase>['db'];
