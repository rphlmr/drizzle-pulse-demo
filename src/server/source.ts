import { readFile } from 'node:fs/promises';

import { examples, type ExampleId } from '../code-examples';

/**
 * Read the source files listed for an example in the code viewer.
 * @returns The paths and file contents, or null when the example ID is unknown.
 */
export async function sourceFiles(id: string) {
  if (!Object.hasOwn(examples, id)) {
    return null;
  }

  return Promise.all(
    examples[id as ExampleId].files.map(async (path) => ({
      path,
      content: await readFile(new URL(`../../${path}`, import.meta.url), 'utf8'),
    })),
  );
}
