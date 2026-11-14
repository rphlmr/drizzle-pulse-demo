import type { ImportAction, ImportFilter, ImportRun } from '../contract';
import { ImportStatus } from '../contract';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { CodeReference } from '@/components/code-reference';
import type { PendingImportAction } from './import-actions';
import { RunRow } from './import-row';

const filters = ['all', ...Object.values(ImportStatus)] as const;

/** Show the latest runs for the selected status and pass filter changes back to the caller. */
export function LiveImports({
  runs,
  filter,
  ready,
  onFilter,
  pendingAction,
  onAction,
}: {
  runs: ImportRun[];
  filter: ImportFilter;
  ready: boolean;
  pendingAction: PendingImportAction;
  onAction: (id: string, action: ImportAction) => void;
  onFilter: (filter: ImportFilter) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-lg">1. Pulse maintains a live query</CardTitle>
          <CodeReference example="collection" label="Collection code" />
        </div>
        <CardDescription>
          Pulse keeps the import rows current in memory. Select Running and let an import finish to
          see the dashboard update its filtered list.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-1" role="group" aria-label="Filter imports by status">
          {filters.map((value) => (
            <Button
              key={value}
              size="sm"
              variant={value === filter ? 'default' : 'outline'}
              aria-pressed={value === filter}
              onClick={() => onFilter(value)}
            >
              {value[0].toUpperCase() + value.slice(1)}
            </Button>
          ))}
        </div>
        <div className="h-88 overflow-auto [scrollbar-gutter:stable]" aria-busy={!ready}>
          <Table className="min-w-[800px] table-fixed">
            <TableHeader>
              <TableRow>
                <TableHead className="w-[27%]">File</TableHead>
                <TableHead className="w-[16%]">Status</TableHead>
                <TableHead className="w-[33%]">Progress</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ready && runs.length ? (
                runs.map((run) => (
                  <RunRow
                    key={run.id}
                    run={run}
                    pendingAction={pendingAction}
                    onAction={onAction}
                  />
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={4} className="h-72 text-center text-muted-foreground">
                    {ready ? 'No imports match this filter.' : 'Loading imports…'}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-xl text-xs text-muted-foreground">
            Showing the latest 10 matches. Pause saves the current progress, and Resume starts from
            that checkpoint. Pulse sends the committed status changes to every tab.
          </p>
          <CodeReference example="cancellation" label="Demo cancel code" />
        </div>
      </CardContent>
    </Card>
  );
}
