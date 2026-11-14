import { check, integer, snakeCase, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

import { ImportStatus } from '../imports/contract';

const importStatusValues = sql.join(
  Object.values(ImportStatus).map((status) => sql`${status}`),
  sql`, `,
);

// Application state, independent of Pulse and of the HTTP connection.
export const imports = snakeCase.table(
  'imports',
  {
    id: uuid().primaryKey().defaultRandom(),
    filename: text().notNull(),
    status: text().$type<ImportStatus>().notNull(),
    workerToken: uuid(),
    totalRows: integer().notNull(),
    processedRows: integer().notNull().default(0),
    error: text(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp({ withTimezone: true }),
  },
  (table) => [
    check('imports_status_valid', sql`${table.status} in (${importStatusValues})`),
    check(
      'imports_processed_rows_between_zero_and_total',
      sql`${table.processedRows} >= 0 and ${table.processedRows} <= ${table.totalRows}`,
    ),
  ],
);

// Each run gets its own contacts so repeated clicks stay independent.
export const contacts = snakeCase.table('contacts', {
  id: uuid().primaryKey().defaultRandom(),
  importId: uuid()
    .notNull()
    .references(() => imports.id, { onDelete: 'cascade' }),
  name: text().notNull(),
  email: text().notNull(),
});
