import { memo, useRef } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { FileVideo } from 'lucide-react'
import { CogIcon } from './ui/cog'
import type { ScanResult } from '@/lib/scanner'

const ROW_HEIGHT = 56

const fileName = (filePath: string) =>
  filePath.split(/[\\/]/).filter(Boolean).pop() ?? filePath

export const ScanList = memo(
  ({
    scans,
    selectedPath,
    busyPaths,
    onSelect,
    selectable = false,
    checkedPaths,
    onToggleChecked,
  }: {
    scans: ScanResult[]
    selectedPath?: string
    busyPaths: Set<string>
    onSelect: (path: string) => void
    selectable?: boolean
    checkedPaths?: Set<string>
    onToggleChecked?: (path: string) => void
  }) => {
    const scrollRef = useRef<HTMLDivElement>(null)
    const virtualizer = useVirtualizer({
      count: scans.length,
      getScrollElement: () => scrollRef.current,
      estimateSize: () => ROW_HEIGHT,
      overscan: 8,
    })
    if (!scans.length) {
      return (
        <div className="flex h-24 items-center justify-center rounded-md border text-sm text-muted-foreground">
          No scanned files yet. Scan files from the explorer to see them here.
        </div>
      )
    }
    return (
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto rounded-md border"
      >
        <div
          className="relative w-full"
          style={{ height: virtualizer.getTotalSize() }}
        >
          {virtualizer.getVirtualItems().map((virtualRow) => {
            const scan = scans[virtualRow.index]
            const selected = selectedPath === scan.path
            return (
              <button
                key={scan.path}
                type="button"
                data-state={selected ? 'selected' : undefined}
                className="absolute left-0 top-0 flex w-full cursor-pointer items-center gap-3 border-b px-3 text-left hover:bg-muted/50 data-[state=selected]:bg-muted"
                style={{
                  height: ROW_HEIGHT,
                  transform: `translateY(${virtualRow.start}px)`,
                }}
                onClick={() =>
                  selectable
                    ? onToggleChecked?.(scan.path)
                    : onSelect(scan.path)
                }
              >
                {selectable && (
                  <input
                    type="checkbox"
                    className="h-4 w-4 shrink-0"
                    checked={checkedPaths?.has(scan.path) ?? false}
                    onChange={() => onToggleChecked?.(scan.path)}
                    onClick={(e) => e.stopPropagation()}
                  />
                )}
                {scan.currentMetadata.cover ? (
                  <img
                    src={scan.currentMetadata.cover}
                    alt=""
                    className="h-10 w-8 shrink-0 rounded object-cover"
                    loading="lazy"
                  />
                ) : (
                  <FileVideo className="h-6 w-6 shrink-0 opacity-50" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {fileName(scan.path)}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {scan.currentMetadata.id ?? ''}
                    {scan.currentMetadata.title
                      ? ` · ${scan.currentMetadata.title}`
                      : ''}
                  </span>
                </span>
                {busyPaths.has(scan.path) && <CogIcon className="shrink-0" />}
              </button>
            )
          })}
        </div>
      </div>
    )
  },
)
