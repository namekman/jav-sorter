import { memo, useMemo, useRef, useState } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Eye, File, Folder, Play, RefreshCcw, Search, X } from 'lucide-react'
import { Spinner } from './ui/spinner'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { CheckIcon } from './ui/check'
import { CogIcon } from './ui/cog'
import { CloudUploadIcon } from './ui/cloud-upload'
import type { listDirectory } from '@/lib/scanner'

type FileEntry = Awaited<ReturnType<typeof listDirectory>>[number]

const ROW_HEIGHT = 40

const FileRow = memo(
  ({
    file,
    selected,
    isInProgress,
    isInQueue,
    isDone,
    onClick,
    onNavigate,
  }: {
    file: FileEntry
    selected: boolean
    isInProgress: boolean
    isInQueue: boolean
    isDone: boolean
    onClick: (
      file: string,
      action: 'sort' | 'open' | 'send' | 'preview',
    ) => void
    onNavigate: (path: string) => void
  }) => (
    <div
      data-state={selected ? 'selected' : undefined}
      className="absolute left-0 top-0 grid w-full grid-cols-[40px_1fr_40px_40px] items-center border-b hover:bg-muted/50 data-[state=selected]:bg-muted"
      style={{ height: ROW_HEIGHT }}
    >
      <Button
        variant="ghost"
        className="cursor-pointer relative"
        disabled={file.type === 'dir'}
        onClick={() => onClick(file.path, 'sort')}
      >
        <CloudUploadIcon />
        {isInProgress && <Spinner className="absolute left-0 bottom-0" />}
        {isDone && <CheckIcon className="absolute right-0 bottom-0" />}
        {isInQueue && <CogIcon className="absolute right-0 top-0" />}
      </Button>
      <a
        className="cursor-pointer flex gap-2 items-center min-w-0"
        onClick={() =>
          file.type === 'dir'
            ? onNavigate(file.path)
            : onClick(file.path, 'open')
        }
      >
        {file.type === 'dir' ? (
          <Folder className="shrink-0" />
        ) : (
          <File className="shrink-0" />
        )}
        <span
          className={file.type === 'dir' ? 'truncate font-medium' : 'truncate'}
        >
          {file.name}
        </span>
      </a>
      <Button
        variant="ghost"
        className="cursor-pointer relative"
        title="Preview in a new tab"
        disabled={file.type === 'dir'}
        onClick={() => onClick(file.path, 'preview')}
      >
        <Eye />
      </Button>
      <Button
        variant="ghost"
        className="cursor-pointer relative"
        disabled={!isDone}
        onClick={() => onClick(file.path, 'send')}
      >
        <Play />
      </Button>
    </div>
  ),
)

export const FileTable = memo(
  ({
    files,
    onClick,
    onNavigate,
    refresh,
    selected,
    inProgress,
    inQueue,
    done,
  }: {
    files: FileEntry[]
    onClick: (
      file: string,
      action: 'sort' | 'open' | 'send' | 'preview',
    ) => void
    onNavigate: (path: string) => void
    refresh: () => void
    selected?: string
    inProgress: Set<string>
    inQueue: Set<string>
    done: Set<string>
  }) => {
    const [filter, setFilter] = useState('')
    const filtered = useMemo(() => {
      const needle = filter.trim().toLowerCase()
      return needle
        ? files.filter((f) => f.name.toLowerCase().includes(needle))
        : files
    }, [files, filter])
    const scrollRef = useRef<HTMLDivElement>(null)
    const virtualizer = useVirtualizer({
      count: filtered.length,
      getScrollElement: () => scrollRef.current,
      estimateSize: () => ROW_HEIGHT,
      overscan: 8,
    })

    return (
      <div className="flex min-h-0 flex-1 flex-col rounded-md border">
        <div className="flex items-center gap-1 border-b p-1">
          <Button variant="ghost" className="cursor-pointer" onClick={refresh}>
            <RefreshCcw />
          </Button>
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 opacity-50" />
            <Input
              className="h-8 pl-8 pr-8"
              placeholder="Filter by name…"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
            {filter && (
              <Button
                variant="ghost"
                className="absolute right-0 top-1/2 h-8 w-8 -translate-y-1/2 cursor-pointer"
                onClick={() => setFilter('')}
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
          <span className="px-1 text-xs text-muted-foreground">
            {filtered.length}/{files.length}
          </span>
        </div>
        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
          {filtered.length ? (
            <div
              className="relative w-full"
              style={{ height: virtualizer.getTotalSize() }}
            >
              {virtualizer.getVirtualItems().map((virtualRow) => {
                const file = filtered[virtualRow.index]
                return (
                  <div
                    key={file.path}
                    style={{
                      height: ROW_HEIGHT,
                      transform: `translateY(${virtualRow.start}px)`,
                    }}
                    className="absolute left-0 top-0 w-full"
                  >
                    <FileRow
                      file={file}
                      selected={selected === file.path}
                      isInProgress={inProgress.has(file.path)}
                      isInQueue={inQueue.has(file.path)}
                      isDone={done.has(file.path)}
                      onClick={onClick}
                      onNavigate={onNavigate}
                    />
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="flex h-24 items-center justify-center text-center">
              {files.length ? 'No files match the filter.' : 'No results.'}
            </div>
          )}
        </div>
      </div>
    )
  },
)
