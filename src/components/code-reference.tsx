import { useState } from 'react';
import { Code2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { CopyCodeButton } from '@/components/copy-code-button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { examples, type ExampleId } from '../code-examples';

/** Load and highlight the source files for an example when its dialog opens. */
export function CodeReference({
  example,
  label = 'View code',
}: {
  example: ExampleId;
  label?: string;
}) {
  const info = examples[example];
  const [files, setFiles] = useState<{ path: string; content: string; html: string }[] | null>(
    null,
  );
  const [error, setError] = useState(false);

  async function load(open: boolean) {
    if (!open || files) {
      return;
    }

    setError(false);

    try {
      const [response, { highlightCode }] = await Promise.all([
        fetch(`/api/source/${example}`),
        import('@/lib/highlight'),
      ]);

      if (!response.ok) {
        throw new Error('Source unavailable');
      }

      const source = (await response.json()) as { path: string; content: string }[];

      setFiles(
        await Promise.all(
          source.map(async (file) => ({
            path: file.path,
            content: file.content,
            html: await highlightCode(file.path, file.content),
          })),
        ),
      );
    } catch {
      setError(true);
    }
  }

  return (
    <Dialog onOpenChange={(open) => void load(open)}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          <Code2 aria-hidden />
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{info.title}</DialogTitle>
          <DialogDescription>{info.why}</DialogDescription>
        </DialogHeader>
        {!files && (
          <p className="text-sm text-muted-foreground">
            {error
              ? 'Could not load source files. Close and reopen to try again.'
              : 'Loading source…'}
          </p>
        )}
        {files?.map((file) => (
          <section key={file.path} className="min-w-0 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <h3 className="min-w-0 break-all font-mono text-xs font-semibold">{file.path}</h3>
              <CopyCodeButton path={file.path} content={file.content} />
            </div>
            {/* Shiki escapes source text before producing this highlighted HTML. */}
            <div className="source-code" dangerouslySetInnerHTML={{ __html: file.html }} />
          </section>
        ))}
      </DialogContent>
    </Dialog>
  );
}
