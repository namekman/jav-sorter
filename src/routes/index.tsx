import { createFileRoute } from '@tanstack/react-router'
import { queryOptions, useQuery } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUp, ChevronLeft, ChevronRight, Home, Trash } from 'lucide-react'
import { isNil, merge } from 'lodash-es'
import { FileTable } from '@/components/FileTable'
import { listFiles } from '@/server/sorter'
import { MetadataForm } from '@/components/MetadataForm'
import { Spinner } from '@/components/ui/spinner'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { MetadataChooserDialog } from '@/components/MetadataChooserDialog'
import { Button } from '@/components/ui/button'
import { Delayer } from '@/components/Delayer'
import { getConfigFn } from '@/server/config'
import { useScanContext } from '@/contexts/ScanContext'

const listDirectoryQuery = (dir: string) =>
  queryOptions({
    queryKey: ['dir', dir],
    queryFn: ({ queryKey }) => listFiles({ data: queryKey[1] }),
  })

const getConfigQuery = queryOptions({
  queryKey: ['config'],
  queryFn: getConfigFn,
})

export const Route = createFileRoute('/')({
  component: Sort,
  loader: async ({ context }) => {
    const config = await context.queryClient.ensureQueryData(getConfigQuery)
    return { config }
  },
})

export function Sort() {
  const { config } = Route.useLoaderData()
  const { scans, queue, remove, update, scan, sort } = useScanContext()
  const [selected, setSelected] = useState<number>()
  const [currentDir, setCurrentDir] = useState(config.sourceDir)
  const {
    data: files,
    refetch,
    isLoading,
  } = useQuery(listDirectoryQuery(currentDir))

  const normalizeDir = (dir: string) => dir.replace(/[\\/]+$/, '')
  const isAtSourceDir =
    normalizeDir(currentDir) === normalizeDir(config.sourceDir)
  const parentDir = (dir: string) => {
    const parent = normalizeDir(dir).replace(/[\\/][^\\/]*$/, '')
    if (!parent) {
      return '/'
    }
    return /^[A-Za-z]:$/.test(parent) ? `${parent}\\` : parent
  }
  // Only a filesystem root ("/", "Y:\") has no parent to move to.
  const isAtFilesystemRoot =
    normalizeDir(parentDir(currentDir)) === normalizeDir(currentDir)
  const goToParent = useCallback(() => {
    setCurrentDir((dir) => parentDir(dir))
  }, [])
  const handleNavigate = useCallback((path: string) => {
    setCurrentDir(path)
  }, [])

  useEffect(() => {
    if (!isNil(selected) && !scans[selected]) {
      setSelected(scans.length ? scans.length - 1 : undefined)
    } else if (!selected && scans.length) {
      setSelected(0)
    }
  }, [scans, selected])

  // The listing only changes on disk when a sorted file leaves the source
  // directory, which also shrinks the scan list. Refetching on every new
  // scan re-downloaded and re-rendered the whole listing each time.
  const prevScansLength = useRef(scans.length)
  useEffect(() => {
    if (scans.length < prevScansLength.current) {
      refetch()
    }
    prevScansLength.current = scans.length
  }, [scans.length, refetch])

  const scansRef = useRef(scans)
  scansRef.current = scans

  const selectedData = useMemo(
    () => (isNil(selected) ? undefined : scans[selected]),
    [scans, selected],
  )

  const doneSet = useMemo(() => new Set(scans.map((s) => s.path)), [scans])
  const queueSet = useMemo(() => new Set(queue.map((t) => t.path)), [queue])
  // The executor runs one task per type at a time, so the first queued
  // task of each type is the one currently running.
  const inProgressSet = useMemo(() => {
    const seen = new Set<string>()
    const running = new Set<string>()
    for (const task of queue) {
      if (!seen.has(task.type)) {
        seen.add(task.type)
        running.add(task.path)
      }
    }
    return running
  }, [queue])

  const handleFileClick = useCallback(
    (item: string, action: 'sort' | 'open' | 'send' | 'preview') => {
      switch (action) {
        case 'sort':
          scan(item)
          break
        case 'send':
          sort(item)
          break
        case 'preview':
          window.open(
            `/watch?path=${encodeURIComponent(item)}`,
            '_blank',
            'noopener,noreferrer',
          )
          break
        case 'open': {
          const idx = scansRef.current.findIndex(({ path }) => path === item)
          if (idx !== -1) {
            setSelected(idx)
          }
          break
        }
      }
    },
    [scan, sort],
  )

  const handleRefresh = useCallback(() => {
    refetch()
  }, [refetch])
  return (
    <div className="grid grid-cols-[300px_1fr] gap-2 h-full">
      <div className="w-full flex flex-col gap-2 max-h-192">
        <div className="grid grid-cols-[30px_150px_30px_30px_30px] gap-2">
          <Button
            className="cursor-pointer"
            variant="ghost"
            disabled={!selected}
            onClick={() => {
              setSelected((s) => (s ?? 0) - 1)
            }}
          >
            <ChevronLeft />
          </Button>
          <Select
            value={`${selected}`}
            onValueChange={(val) => setSelected(isNil(val) ? undefined : +val)}
          >
            <SelectTrigger className="w-full overflow-hidden">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {scans.map((val, idx) => (
                <SelectItem key={val.path} value={`${idx}`}>
                  {val.path.split(/[\\/]/).slice(-1)[0]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            className="cursor-pointer"
            variant="ghost"
            disabled={isNil(selected) || selected === scans.length - 1}
            onClick={() => {
              setSelected((s) => (s ?? 0) + 1)
            }}
          >
            <ChevronRight />
          </Button>
          {!isNil(selected) && selectedData && (
            <MetadataChooserDialog
              data={selectedData}
              onSubmit={(metadata) => {
                update({
                  path: selectedData.path,
                  currentMetadata: merge(
                    selectedData.currentMetadata,
                    metadata,
                  ),
                  reload: true,
                })
              }}
            />
          )}
          {!isNil(selected) && (
            <Button
              className="cursor-pointer"
              onClick={() => {
                selectedData && remove(selectedData.path)
              }}
            >
              <Trash />
            </Button>
          )}
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            className="cursor-pointer"
            title="Parent folder"
            disabled={isAtFilesystemRoot}
            onClick={goToParent}
          >
            <ArrowUp />
          </Button>
          <Button
            variant="ghost"
            className="cursor-pointer"
            title="Source folder"
            disabled={isAtSourceDir}
            onClick={() => setCurrentDir(config.sourceDir)}
          >
            <Home />
          </Button>
          <span
            className="min-w-0 flex-1 truncate text-xs text-muted-foreground"
            title={currentDir}
          >
            {currentDir}
          </span>
        </div>
        {isLoading ? (
          <Spinner />
        ) : (
          <FileTable
            files={files ?? []}
            refresh={handleRefresh}
            onClick={handleFileClick}
            onNavigate={handleNavigate}
            selected={selectedData?.path}
            inProgress={inProgressSet}
            inQueue={queueSet}
            done={doneSet}
          />
        )}
      </div>
      <div>
        {selectedData && (
          <Delayer data={selectedData}>
            <MetadataForm media={selectedData} />
          </Delayer>
        )}
      </div>
    </div>
  )
}
