import { migrate } from 'drizzle-orm/postgres/migrator';

import { connectDatabase } from './client';

const { db, pool } = connectDatabase();

try {
  await migrate(db, { migrationsFolder: './drizzle' });
  console.log('Database is ready.');
} finally {
  await pool.end();
}
