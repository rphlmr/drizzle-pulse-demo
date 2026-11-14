import { pulse } from 'drizzle-pulse';
import { z } from 'zod';

import { imports } from '../db/schema';
import { ImportStatus } from '../imports/contract';

// Start here: a normal table becomes a query whose result stays up to date.
const importsPulse = pulse(imports);

export const allImports = importsPulse.query();

export const statusSchema = z.enum(ImportStatus);

// Filter the CDC subscription in Pulse and project only the fields the feed uses.
export const completionEvents = importsPulse
  .args(z.object({ status: statusSchema }))
  .query((ctx) => ctx.query({ status: ctx.args.status }))
  .columns({ id: true, filename: true, status: true });
