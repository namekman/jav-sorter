import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { merge } from 'lodash-es'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Play,
  Search,
  Trash,
} from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import type { ScanResult } from '@/lib/scanner'
import { Input } from '@/components/ui/input'
import { Delayer } from '@/components/Delayer'
import { MetadataChooserDialog } from '@/components/MetadataChooserDialog'
import { MetadataForm } from '@/components/MetadataForm'
import { ScanList } from '@/components/ScanList'
import { Button } from '@/components/ui/button'
import { useScanContext } from '@/contexts/ScanContext'

export const Route = createFileRoute('/scan')({
  validateSearch: (search: Record<string, unknown>) => ({
    path: typeof search.path === 'string' ? search.path : '',
  }),
  component: ScanDetail,
})

const fileName = (filePath: string) =>
  filePath.split(/[\\/]/).filter(Boolean).pop() ?? filePath

function ScanDetail() {
  const { path } = Route.useSearch()
  const navigate = useNavigate()
  const { scans, queue, remove, update, scan } = useScanContext()
  const [manualId, setManualId] = useState('')
  const idx = scans.findIndex((scan) => scan.path === path)
  const data: ScanResult | undefined = idx === -1 ? undefined : scans[idx]
  const busyPaths = new Set(queue.map((t) => t.path))

  const goTo = (target: ScanResult | undefined) => {
    if (target) {
      void navigate({ to: '/scan', search: { path: target.path } })
    }
  }

  if (!data) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-sm text-muted-foreground">
          This scan is no longer available. It may have been sorted or removed.
        </p>
        <Button asChild variant="outline">
          <Link to="/">
            <ArrowLeft /> Back to library
          </Link>
        </Button>
      </div>
    )
  }

  const prev = idx > 0 ? scans[idx - 1] : undefined
  const next = idx < scans.length - 1 ? scans[idx + 1] : undefined

  const actionBar = (
    <>
      <Button
        variant="ghost"
        className="cursor-pointer"
        title="Previous scan"
        disabled={!prev}
        onClick={() => goTo(prev)}
      >
        <ChevronLeft />
      </Button>
      <Button
        variant="ghost"
        className="cursor-pointer"
        title="Preview in a new tab"
        onClick={() =>
          window.open(
            `/watch?path=${encodeURIComponent(data.path)}`,
            '_blank',
            'noopener,noreferrer',
          )
        }
      >
        <Play />
      </Button>
      <MetadataChooserDialog
        data={data}
        onSubmit={(metadata) => {
          update({
            path: data.path,
            currentMetadata: merge(data.currentMetadata, metadata),
            reload: true,
          })
        }}
      />
      <Button
        variant="ghost"
        className="cursor-pointer"
        title="Remove scan"
        onClick={() => {
          remove(data.path)
          void navigate({ to: '/' })
        }}
      >
        <Trash />
      </Button>
      <Button
        variant="ghost"
        className="cursor-pointer"
        title="Next scan"
        disabled={!next}
        onClick={() => goTo(next)}
      >
        <ChevronRight />
      </Button>
    </>
  )

  return (
    <div className="flex h-full flex-col gap-2 lg:grid lg:grid-cols-[300px_1fr]">
      <aside className="hidden min-h-0 flex-col gap-2 lg:flex">
        <h2 className="text-base font-semibold">Scanned files</h2>
        <ScanList
          scans={scans}
          selectedPath={data.path}
          busyPaths={busyPaths}
          onSelect={(target) =>
            goTo(scans.find((scan) => scan.path === target))
          }
        />
      </aside>
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        <div className="flex items-center gap-1">
          <Button asChild variant="ghost" className="cursor-pointer lg:hidden">
            <Link to="/" title="Back to library">
              <ArrowLeft />
            </Link>
          </Button>
          <span
            className="min-w-0 flex-1 truncate text-sm font-medium"
            title={data.path}
          >
            {fileName(data.path)}
          </span>
          <span className="hidden items-center gap-1 sm:flex">{actionBar}</span>
        </div>
        <div className="flex items-center gap-2">
          <Input
            className="h-8 max-w-56 flex-1"
            placeholder={data.currentMetadata.id ?? 'Product code'}
            value={manualId}
            onChange={(e) => setManualId(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && manualId.trim()) {
                scan(data.path, manualId.trim())
                toast.info(`Re-searching ${data.path} as ${manualId.trim()}`)
              }
            }}
          />
          <Button
            variant="outline"
            className="h-8 cursor-pointer"
            disabled={!manualId.trim()}
            title="Re-search providers with this product code instead of the filename-derived one"
            onClick={() => {
              scan(data.path, manualId.trim())
              toast.info(`Re-searching as ${manualId.trim()}`)
            }}
          >
            <Search /> Search by ID
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto pb-16 lg:pb-0">
          <Delayer data={data}>
            <MetadataForm media={data} />
          </Delayer>
        </div>
        <div className="fixed inset-x-0 bottom-14 z-40 flex items-center justify-between border-t bg-background px-2 py-1 lg:hidden">
          {actionBar}
        </div>
      </div>
    </div>
  )
}
