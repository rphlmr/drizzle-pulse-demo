import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { ImportStatus, type ImportAction, type ImportActivity } from '../contract';
import { ImportActions, type PendingImportAction } from './import-actions';

const toastId = 'import-progress';
const hideDelayMs = 2_000;

/** Keep a single toast in sync with the active imports reported by SSE. */
export function ImportProgressToast({
  activity,
  pendingAction,
  onAction,
}: {
  activity?: ImportActivity[];
  pendingAction: PendingImportAction;
  onAction: (id: string, action: ImportAction) => void;
}) {
  const lastSnapshot = useRef<ImportActivity[] | undefined>(undefined);
  const [runs, setRuns] = useState<ImportActivity[]>([]);

  useEffect(() => {
    if (!activity) {
      return;
    }

    const previous = lastSnapshot.current;
    lastSnapshot.current = activity;
    const lastFinishedAt = previous?.find((run) => run.finishedAt)?.finishedAt;
    const previousIds = new Set(previous?.map((run) => run.id));

    setRuns((shown) => {
      const shownIds = new Set(shown.map((run) => run.id));

      return activity.filter((run) => {
        if (!run.finishedAt || shownIds.has(run.id)) {
          return true;
        }

        // Include imports that finished between snapshots without replaying past runs on page load.
        return (
          previous &&
          run.finishedAt &&
          (!lastFinishedAt || run.finishedAt >= lastFinishedAt) &&
          !previousIds.has(run.id)
        );
      });
    });
  }, [activity]);

  const running = runs.filter((run) => run.status === ImportStatus.Running).length;
  const unfinished = runs.some((run) => run.finishedAt === null);
  const lastFinished = runs.find((run) => run.finishedAt);
  const finishedId = lastFinished?.id;
  const finishedAt = lastFinished?.finishedAt;

  useEffect(() => {
    if (runs.length === 0) {
      toast.dismiss(toastId);
      return;
    }

    toast.custom(
      () => (
        <Card
          className="w-[min(22rem,calc(100vw_-_2rem))] p-4 shadow-lg"
          aria-label="Import activity"
        >
          <div className="flex items-center justify-between gap-3 text-sm">
            <h2 className="font-semibold">Imports</h2>
            <p className="text-muted-foreground">
              {running ? `${running} in progress` : unfinished ? 'Waiting' : 'Finished'}
            </p>
          </div>
          <ul className="mt-3 max-h-[40vh] space-y-3 overflow-y-auto">
            {runs.map((run) => {
              const progress = run.totalRows ? (run.processedRows / run.totalRows) * 100 : 0;

              return (
                <li key={run.id} className="space-y-1.5">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="min-w-0 flex-1 truncate font-medium" title={run.filename}>
                      {run.filename}
                    </span>
                    <span
                      className={
                        run.status === ImportStatus.Failed
                          ? 'shrink-0 text-xs text-destructive capitalize'
                          : 'shrink-0 text-xs text-muted-foreground capitalize'
                      }
                    >
                      {run.status === ImportStatus.Running ? 'Importing' : run.status}
                    </span>
                    <ImportActions
                      run={run}
                      pendingAction={pendingAction}
                      onAction={onAction}
                      iconOnly
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    <Progress
                      value={progress}
                      variant={run.status === ImportStatus.Cancelled ? 'destructive' : 'default'}
                      aria-label={`${run.filename} progress`}
                    />
                    <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                      {run.processedRows} / {run.totalRows}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      ),
      { id: toastId, duration: Infinity, dismissible: false },
    );
  }, [runs, running, unfinished, pendingAction, onAction]);

  useEffect(() => {
    if (unfinished || !finishedId) {
      return;
    }

    const timer = setTimeout(() => setRuns([]), hideDelayMs);

    return () => clearTimeout(timer);
  }, [unfinished, finishedId, finishedAt]);

  return null;
}
