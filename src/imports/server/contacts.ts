import { z } from 'zod';

const ContactSchema = z.object({
  name: z.string().trim().min(1),
  email: z.email().trim(),
});

/**
 * Parse the contacts in one batch before the worker starts its transaction.
 * @throws InvalidContactError with the CSV line number, including the header and previous batches.
 */
export function validateContacts({
  records,
  processedRows,
}: {
  records: unknown[];
  processedRows: number;
}) {
  return records.map((record, index) => {
    const result = ContactSchema.safeParse(record);

    if (!result.success) {
      throw new InvalidContactError(
        `CSV line ${processedRows + index + 2}: expected a name and a valid email address.`,
      );
    }

    return result.data;
  });
}

export class InvalidContactError extends Error {}
