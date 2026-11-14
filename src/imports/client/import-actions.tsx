import { LoaderCircle, Pause, Play, Square } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { ImportStatus, type ImportAction, type ImportRun } from '../contract';

/** The action request currently shared by the table and the toast. */
export type PendingImportAction = { id: string; action: ImportAction } | null;

const actionDetails = {
  pause: { label: 'Pause', Icon: Pause },
  resume: { label: 'Resume', Icon: Play },
  cancel: { label: 'Cancel', Icon: Square },
} satisfies Record<ImportAction, { label: string; Icon: typeof Pause }>;

/** Show the import controls available in the current status. */
export function ImportActions({
  run,
  pendingAction,
  onAction,
  iconOnly = false,
}: {
  run: Pick<ImportRun, 'id' | 'status'>;
  pendingAction: PendingImportAction;
  onAction: (id: string, action: ImportAction) => void;
  iconOnly?: boolean;
}) {
  const actions: ImportAction[] = [];
  if (run.status === ImportStatus.Running || run.status === ImportStatus.Queued) {
    actions.push('pause');
  }

  if (run.status === ImportStatus.Paused) {
    actions.push('resume');
  }

  if (actions.length === 0) {
    return null;
  }

  actions.push('cancel');

  return (
    <div className={iconOnly ? 'flex shrink-0 gap-1' : 'flex justify-end gap-2'}>
      {actions.map((action) => {
        const { label, Icon } = actionDetails[action];
        const busy = pendingAction?.id === run.id && pendingAction.action === action;

        return (
          <Button
            key={action}
            type="button"
            variant={iconOnly ? 'ghost' : 'outline'}
            size={iconOnly ? 'icon' : 'sm'}
            className={iconOnly ? 'size-8' : undefined}
            onClick={() => onAction(run.id, action)}
            disabled={pendingAction !== null}
            aria-label={`${label} import ${run.id}`}
            aria-busy={busy}
            title={iconOnly ? label : undefined}
          >
            {busy ? (
              <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden />
            ) : (
              iconOnly && <Icon aria-hidden />
            )}
            {!iconOnly && label}
          </Button>
        );
      })}
    </div>
  );
}
