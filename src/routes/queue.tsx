import { createFileRoute } from '@tanstack/react-router'
import { RotateCcw, Trash2, Undo2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useScanContext } from '@/contexts/ScanContext'

export const Route = createFileRoute('/queue')({
  component: QueuePage,
})

const fileName = (filePath: string) =>
  filePath.split(/[\\/]/).filter(Boolean).pop() ?? filePath

function QueuePage() {
  const {
    queue,
    failures,
    retryFailure,
    dismissFailure,
    clearFailures,
    sorted,
    undoSort,
  } = useScanContext()
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8">
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">
          Task queue {queue.length ? `(${queue.length})` : ''}
        </h2>
        {queue.length ? (
          <ul className="divide-y rounded-md border">
            {queue.map((task, idx) => (
              <li
                key={`${task.type}-${task.path}-${idx}`}
                className="flex items-center gap-3 px-3 py-2 text-sm"
              >
                <span className="w-12 shrink-0 font-medium uppercase">
                  {task.type}
                </span>
                <span className="min-w-0 flex-1 truncate" title={task.path}>
                  {fileName(task.path)}
                </span>
                <span className="hidden truncate text-xs text-muted-foreground sm:block">
                  {task.path}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No tasks queued.</p>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">
            Failures {failures.length ? `(${failures.length})` : ''}
          </h2>
          {!!failures.length && (
            <Button
              variant="ghost"
              className="cursor-pointer"
              onClick={clearFailures}
            >
              Clear all
            </Button>
          )}
        </div>
        {failures.length ? (
          <ul className="divide-y rounded-md border">
            {failures.map((failure, idx) => (
              <li
                key={`${failure.at}-${idx}`}
                className="flex items-start gap-3 px-3 py-2 text-sm"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">
                    {failure.task.type}: {fileName(failure.task.path)}
                  </span>
                  <span className="block text-xs text-destructive">
                    {failure.message}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {new Date(failure.at).toLocaleString()} ·{' '}
                    {failure.task.path}
                  </span>
                </span>
                <Button
                  variant="outline"
                  className="cursor-pointer"
                  title="Retry this task"
                  onClick={() => retryFailure(failure)}
                >
                  <RotateCcw /> Retry
                </Button>
                <Button
                  variant="ghost"
                  className="cursor-pointer"
                  title="Dismiss"
                  onClick={() => dismissFailure(failure)}
                >
                  <X />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            No failures recorded in this session.
          </p>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">
          Recently sorted {sorted.length ? `(${sorted.length})` : ''}
        </h2>
        {sorted.length ? (
          <ul className="divide-y rounded-md border">
            {sorted.map((record) => (
              <li
                key={record.path}
                className="flex items-start gap-3 px-3 py-2 text-sm"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">
                    {fileName(record.path)}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    → {record.dest} · {new Date(record.at).toLocaleString()}
                  </span>
                </span>
                <Button
                  variant="outline"
                  className="cursor-pointer"
                  title="Move the file back and rescan it"
                  onClick={() => undoSort(record.path)}
                >
                  <Undo2 /> Undo sort
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            Nothing sorted yet in the recorded history.
          </p>
        )}
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          <Trash2 className="h-3 w-3" /> Undo moves the video back to its
          original folder and rescans it; downloaded assets and the XML sidecar
          stay in the target folder.
        </p>
      </section>
    </div>
  )
}
