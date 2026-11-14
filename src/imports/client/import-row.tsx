import { FileSpreadsheet, LoaderCircle } from 'lucide-react';

import { ImportStatus, type ImportAction, type ImportRun } from '../contract';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { TableCell, TableRow } from '@/components/ui/table';
import { ImportActions, type PendingImportAction } from './import-actions';

const number = new Intl.NumberFormat('en');

const time = new Intl.DateTimeFormat('en', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

const statusLabel = {
  queued: 'Queued',
  running: 'Importing',
  paused: 'Paused',
  completed: 'Completed',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

/** Show one import's progress and the actions available in its current status. */
export function RunRow({
  run,
  pendingAction,
  onAction,
}: {
  run: ImportRun;
  pendingAction: PendingImportAction;
  onAction: (id: string, action: ImportAction) => void;
}) {
  const percent = run.totalRows ? Math.round((run.processedRows / run.totalRows) * 100) : 0;

  return (
    <TableRow>
      <TableCell className="min-w-48 py-5">
        <div className="flex items-center gap-3">
          <FileSpreadsheet className="size-5 text-muted-foreground" aria-hidden />
          <div>
            <p className="font-medium">{run.filename}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {time.format(new Date(run.createdAt))} · {run.id.slice(0, 8)}
            </p>
          </div>
        </div>
      </TableCell>
      <TableCell>
        <Badge
          variant={
            run.status === ImportStatus.Failed
              ? 'destructive'
              : run.status === ImportStatus.Running
                ? 'secondary'
                : 'outline'
          }
        >
          {run.status === ImportStatus.Running && (
            <LoaderCircle
              className="mr-1 size-3 animate-spin motion-reduce:animate-none"
              aria-hidden
            />
          )}
          {statusLabel[run.status]}
        </Badge>
      </TableCell>
      <TableCell className="min-w-56">
        <div className="mb-2 flex justify-between gap-4 text-xs tabular-nums">
          <span>
            {number.format(run.processedRows)} / {number.format(run.totalRows)} contacts
          </span>
          <span>{percent}%</span>
        </div>
        <Progress
          value={percent}
          variant={run.status === ImportStatus.Cancelled ? 'destructive' : 'default'}
          aria-label={`Import ${run.id} progress`}
        />
        {run.error && <p className="mt-2 max-w-sm text-xs text-destructive">{run.error}</p>}
      </TableCell>
      <TableCell>
        <ImportActions run={run} pendingAction={pendingAction} onAction={onAction} />
      </TableCell>
    </TableRow>
  );
}
