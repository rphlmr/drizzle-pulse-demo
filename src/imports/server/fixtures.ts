import { readFile } from 'node:fs/promises';
import { parse } from 'csv-parse/sync';
import { z } from 'zod';

import { importFixtures } from '../contract';

export const ImportFixtureSchema = z.enum(importFixtures);

export const fixtureFilenames = {
  valid: 'contacts.csv',
  invalid: 'contacts-invalid.csv',
} as const;

/** Read a bundled CSV. Contact validation happens in the worker. */
export async function readContactsFixture(fixture: z.output<typeof ImportFixtureSchema>) {
  const filename = fixtureFilenames[fixture];
  const csv = await readFile(new URL(`../../../data/${filename}`, import.meta.url), 'utf8');
  const records: unknown[] = parse(csv, {
    columns: true,
    skip_empty_lines: true,
    bom: true,
  });

  return { filename, records };
}
