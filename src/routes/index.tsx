import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { queryOptions, useQuery } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUp, Home, ScanSearch, SquareCheck } from 'lucide-react'
import { toast } from 'sonner'
import { FileTable } from '@/components/FileTable'
import { ManualSearchDialog } from '@/components/ManualSearchDialog'
import { bulkApplyProvider, providerNames } from '@/lib/bulk'
import { ScanList } from '@/components/ScanList'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { listFiles } from '@/server/sorter'
import { Spinner } from '@/components/ui/spinner'
import { Button } from '@/components/ui/button'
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
  component: Library,
  loader: async ({ context }) => {
    const config = await context.queryClient.ensureQueryData(getConfigQuery)
    return { config }
  },
})

const normalizeDir = (dir: string) => dir.replace(/[\\/]+$/, '')

const parentDir = (dir: string) => {
  const parent = normalizeDir(dir).replace(/[\\/][^\\/]*$/, '')
  if (!parent) {
    return '/'
  }
  return /^[A-Za-z]:$/.test(parent) ? `${parent}\\` : parent
}

export function Library() {
  const { config } = Route.useLoaderData()
  const navigate = useNavigate()
  const { scans, queue, scan, sort, update, remove } = useScanContext()
  const [currentDir, setCurrentDir] = useState(config.sourceDir)
  const [scanFilter, setScanFilter] = useState('')
  const [scanIssue, setScanIssue] = useState<
    'all' | 'missing-cover' | 'missing-actors' | 'missing-title'
  >('all')
  const filteredScans = useMemo(() => {
    const needle = scanFilter.trim().toLowerCase()
    return scans.filter((scan) => {
      const m = scan.currentMetadata
      if (scanIssue === 'missing-cover' && m.cover) return false
      if (scanIssue === 'missing-actors' && m.actors?.length) return false
      if (scanIssue === 'missing-title' && m.title) return false
      if (!needle) return true
      return (
        scan.path.toLowerCase().includes(needle) ||
        m.id?.toLowerCase().includes(needle) ||
        m.title?.toLowerCase().includes(needle) ||
        m.actors?.some((a) => a.jpName.includes(scanFilter.trim()))
      )
    })
  }, [scans, scanFilter, scanIssue])
  const [selectMode, setSelectMode] = useState(false)
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const toggleChecked = useCallback((path: string) => {
    setChecked((current) => {
      const next = new Set(current)
      if (next.has(path)) {
        next.delete(path)
      } else {
        next.add(path)
      }
      return next
    })
  }, [])
  const [bulkProvider, setBulkProvider] = useState('dmm-ja')
  const applyBulkProvider = useCallback(() => {
    const updates = bulkApplyProvider(scans, checked, bulkProvider)
    for (const entry of updates) {
      update(entry)
    }
    toast.success(
      updates.length
        ? `Applied ${bulkProvider} metadata to ${updates.length} scan(s)`
        : `No selected scan has a ${bulkProvider} candidate`,
    )
  }, [scans, checked, bulkProvider, update])
  const removeChecked = useCallback(() => {
    for (const path of checked) {
      remove(path)
    }
    setChecked(new Set())
    setSelectMode(false)
  }, [checked, remove])
  const sortChecked = useCallback(() => {
    for (const path of checked) {
      sort(path)
    }
    setChecked(new Set())
    setSelectMode(false)
  }, [checked, sort])
  const {
    data: files,
    refetch,
    isLoading,
  } = useQuery(listDirectoryQuery(currentDir))

  const isAtSourceDir =
    normalizeDir(currentDir) === normalizeDir(config.sourceDir)
  // Only a filesystem root ("/", "Y:\") has no parent to move to.
  const isAtFilesystemRoot =
    normalizeDir(parentDir(currentDir)) === normalizeDir(currentDir)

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

  const doneSet = useMemo(() => new Set(scans.map((s) => s.path)), [scans])
  const queueSet = useMemo(() => new Set(queue.map((t) => t.path)), [queue])
  const busySet = queueSet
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

  const scansRef = useRef(scans)
  scansRef.current = scans

  const openScan = useCallback(
    (path: string) => {
      void navigate({ to: '/scan', search: { path } })
    },
    [navigate],
  )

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
        case 'open':
          if (scansRef.current.some(({ path }) => path === item)) {
            openScan(item)
          }
          break
      }
    },
    [scan, sort, openScan],
  )

  const handleRefresh = useCallback(() => {
    refetch()
  }, [refetch])

  return (
    <div className="flex h-full min-w-0 flex-col gap-3 lg:grid lg:grid-cols-[340px_1fr]">
      <section className="flex h-[46dvh] min-w-0 flex-col gap-2 lg:h-auto lg:min-h-0">
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            className="cursor-pointer"
            title="Parent folder"
            disabled={isAtFilesystemRoot}
            onClick={() => setCurrentDir((dir) => parentDir(dir))}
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
          <ManualSearchDialog />
          <Button
            variant="outline"
            className="cursor-pointer"
            title="Scan every video in this folder, recursively"
            onClick={() => scan(currentDir)}
          >
            <ScanSearch />
            <span className="hidden min-[480px]:inline">Scan folder</span>
          </Button>
        </div>
        {isLoading ? (
          <Spinner />
        ) : (
          <FileTable
            files={files ?? []}
            refresh={handleRefresh}
            onClick={handleFileClick}
            onNavigate={setCurrentDir}
            inProgress={inProgressSet}
            inQueue={queueSet}
            done={doneSet}
          />
        )}
      </section>
      <section className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Scanned files</h2>
          <span className="flex items-center gap-1">
            <span className="text-xs text-muted-foreground">
              {selectMode
                ? `${checked.size} selected`
                : `${scans.length} ready`}
            </span>
            {selectMode && (
              <>
                <Select value={bulkProvider} onValueChange={setBulkProvider}>
                  <SelectTrigger className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {providerNames.map((name) => (
                      <SelectItem key={name} value={name}>
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  variant="outline"
                  className="cursor-pointer"
                  disabled={!checked.size}
                  onClick={applyBulkProvider}
                >
                  Apply provider
                </Button>
                <Button
                  variant="outline"
                  className="cursor-pointer"
                  disabled={!checked.size}
                  onClick={sortChecked}
                >
                  Sort selected
                </Button>
                <Button
                  variant="ghost"
                  className="cursor-pointer"
                  disabled={!checked.size}
                  onClick={removeChecked}
                >
                  Remove
                </Button>
              </>
            )}
            <Button
              variant={selectMode ? 'secondary' : 'ghost'}
              className="cursor-pointer"
              title="Select files to sort in batch"
              onClick={() => {
                setSelectMode((mode) => !mode)
                setChecked(new Set())
              }}
            >
              <SquareCheck />
            </Button>
          </span>
        </div>
        <div className="flex gap-2">
          <Input
            className="h-9 flex-1"
            placeholder="Search scans by file, code, title, actress…"
            value={scanFilter}
            onChange={(e) => setScanFilter(e.target.value)}
          />
          <Select
            value={scanIssue}
            onValueChange={(value) => setScanIssue(value as typeof scanIssue)}
          >
            <SelectTrigger className="w-32 min-[480px]:w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All scans</SelectItem>
              <SelectItem value="missing-cover">Missing cover</SelectItem>
              <SelectItem value="missing-actors">Missing actresses</SelectItem>
              <SelectItem value="missing-title">Missing title</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <ScanList
          scans={filteredScans}
          busyPaths={busySet}
          onSelect={openScan}
          selectable={selectMode}
          checkedPaths={checked}
          onToggleChecked={toggleChecked}
        />
      </section>
    </div>
  )
}
