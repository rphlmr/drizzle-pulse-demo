import { FileSpreadsheet, FileWarning, LoaderCircle, Upload } from 'lucide-react';

import type { ImportFixture } from '../contract';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CodeReference } from '@/components/code-reference';

export interface ImportNotice {
  message: string;
  tone: 'error' | 'info';
}

/** Show the bundled CSV choices and start a run with the selected fixture. */
export function ImportFile({
  starting,
  disabled,
  limit,
  notice,
  onImport,
}: {
  starting: ImportFixture | null;
  disabled: boolean;
  limit: number | null;
  notice: ImportNotice | null;
  onImport: (fixture: ImportFixture) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <FileSpreadsheet className="size-5" aria-hidden />
          Demo controls · change data in Postgres
        </CardTitle>
        <CardDescription>These controls belong to the demo application, not Pulse.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <p className="max-w-md text-sm text-muted-foreground">
            Start an import to generate progress updates. The demo worker performs the import; Pulse
            follows its committed progress so the worker needs no frontend event publishing.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => onImport('valid')}
              disabled={disabled || starting !== null}
              aria-busy={starting === 'valid'}
            >
              {starting === 'valid' ? (
                <LoaderCircle className="animate-spin" aria-hidden />
              ) : (
                <Upload aria-hidden />
              )}
              Import demo file
            </Button>
            <Button
              variant="outline"
              onClick={() => onImport('invalid')}
              disabled={disabled || starting !== null}
              aria-busy={starting === 'invalid'}
            >
              {starting === 'invalid' ? (
                <LoaderCircle className="animate-spin" aria-hidden />
              ) : (
                <FileWarning aria-hidden />
              )}
              Import invalid CSV
            </Button>
          </div>
        </div>
        <div className="h-20 overflow-y-auto" role={notice?.tone === 'error' ? 'alert' : 'status'}>
          <p
            className={`text-xs leading-5 ${notice?.tone === 'error' ? 'text-destructive' : 'text-muted-foreground'}`}
          >
            {notice?.message ??
              'The invalid CSV demonstrates another database state: the demo records a validation error. Pulse makes the updated row enter the Failed query. Cancel and worker limits are demo application logic.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            {limit ? `Demo worker limit: ${limit} · configurable in .env` : 'Loading capacity…'}
          </span>
          <div className="flex flex-wrap gap-1">
            <CodeReference example="import" label="Demo import code" />
            <CodeReference example="concurrency" label="Demo worker limit" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
