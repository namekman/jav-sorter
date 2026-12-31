import { Link, createFileRoute } from '@tanstack/react-router'
import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import type { HealthReport } from '@/server/health'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { getHealthFn, writeMetadataToTargetFn } from '@/server/health'
import { refreshActressImageFn } from '@/server/actress'
import { removeScanFn } from '@/server/sorter'

export const Route = createFileRoute('/health')({
  component: HealthPage,
})

const fileName = (filePath: string) =>
  filePath.split(/[\\/]/).filter(Boolean).pop() ?? filePath

const Section = ({
  title,
  description,
  paths,
  linkToScan = true,
}: {
  title: string
  description: string
  paths: string[]
  linkToScan?: boolean
}) => (
  <section className="flex flex-col gap-2">
    <h2 className="text-lg font-semibold">
      {title} {paths.length ? `(${paths.length})` : ''}
    </h2>
    <p className="text-sm text-muted-foreground">{description}</p>
    {paths.length ? (
      <ul className="divide-y rounded-md border">
        {paths.slice(0, 100).map((scanPath) => (
          <li key={scanPath} className="px-3 py-2 text-sm">
            {linkToScan ? (
              <Link
                to="/scan"
                search={{ path: scanPath }}
                className="block truncate hover:underline"
                title={scanPath}
              >
                {fileName(scanPath)}
              </Link>
            ) : (
              <span className="block truncate" title={scanPath}>
                {fileName(scanPath)}
              </span>
            )}
          </li>
        ))}
      </ul>
    ) : (
      <p className="text-sm text-muted-foreground">None.</p>
    )}
    {paths.length > 100 && (
      <p className="text-xs text-muted-foreground">
        Showing the first 100 of {paths.length}.
      </p>
    )}
  </section>
)

const BrokenActressImages = ({
  actresses,
}: {
  actresses: HealthReport['brokenActressImages']
}) => {
  const [fixed, setFixed] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState<string | undefined>(undefined)
  const visible = actresses.filter((a) => !fixed.has(a.thumbnail))
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold">
        Broken actress images {visible.length ? `(${visible.length})` : ''}
      </h2>
      <p className="text-sm text-muted-foreground">
        Actress thumbnails that no longer answer. Looking up a new image updates
        the actress in jvThumbs.csv.
      </p>
      {visible.length ? (
        <ul className="divide-y rounded-md border">
          {visible.slice(0, 100).map((actress) => (
            <li
              key={actress.thumbnail}
              className="flex items-center gap-3 px-3 py-2 text-sm"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">
                  {actress.jpName}
                  {actress.enName ? ` · ${actress.enName}` : ''}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {actress.thumbnail}
                </span>
              </span>
              <Button
                variant="outline"
                className="cursor-pointer"
                disabled={busy === actress.thumbnail}
                onClick={async () => {
                  setBusy(actress.thumbnail)
                  try {
                    const updated = await refreshActressImageFn({
                      data: {
                        jpName: actress.jpName,
                        enName: actress.enName,
                      },
                    })
                    if (updated?.thumbnail) {
                      setFixed((current) =>
                        new Set(current).add(actress.thumbnail),
                      )
                      toast.success(`New image saved for ${actress.jpName}`)
                    } else {
                      toast.error('No provider returned an image')
                    }
                  } catch (error) {
                    toast.error(
                      error instanceof Error ? error.message : 'Lookup failed',
                    )
                  } finally {
                    setBusy(undefined)
                  }
                }}
              >
                <RefreshCw />
                {busy === actress.thumbnail ? 'Looking up…' : 'New image'}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">None.</p>
      )}
    </section>
  )
}

const formatSize = (bytes: number | null) =>
  bytes === null
    ? 'no video in target'
    : bytes >= 1e9
      ? `${(bytes / 1e9).toFixed(2)} GB`
      : `${(bytes / 1e6).toFixed(1)} MB`

const TargetDuplicates = ({
  entries,
}: {
  entries: HealthReport['targetDuplicates']
}) => {
  const queryClient = useQueryClient()
  const [done, setDone] = useState<Set<string>>(new Set())
  const visible = entries.filter((e) => !done.has(e.path))
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['health'] })
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold">
        Already in the target folder{' '}
        {visible.length ? `(${visible.length})` : ''}
      </h2>
      <p className="text-sm text-muted-foreground">
        A folder with this product code already exists in the target directory.
        Compare sizes, then either write this scan's metadata into the sorted
        copy's NFO or drop the duplicate scan.
      </p>
      {visible.length ? (
        <ul className="divide-y rounded-md border">
          {visible.map((entry) => (
            <li
              key={entry.path}
              className="flex items-start gap-3 px-3 py-2 text-sm"
            >
              <span className="min-w-0 flex-1">
                <Link
                  to="/scan"
                  search={{ path: entry.path }}
                  className="block truncate font-medium hover:underline"
                  title={entry.path}
                >
                  {entry.id} · {fileName(entry.path)}
                </Link>
                <span className="block text-xs text-muted-foreground">
                  source {formatSize(entry.sourceBytes)} · target{' '}
                  {formatSize(entry.targetBytes)}
                </span>
              </span>
              <Button
                variant="outline"
                className="cursor-pointer"
                onClick={async () => {
                  try {
                    await writeMetadataToTargetFn({ data: entry.path })
                    toast.success(`Metadata written to ${entry.targetFolder}`)
                  } catch (error) {
                    toast.error(
                      error instanceof Error ? error.message : 'Failed',
                    )
                  }
                }}
              >
                Write metadata to target
              </Button>
              <Button
                variant="ghost"
                className="cursor-pointer"
                onClick={async () => {
                  await removeScanFn({ data: entry.path })
                  setDone((current) => new Set(current).add(entry.path))
                  void refresh()
                }}
              >
                Drop scan
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">None.</p>
      )}
    </section>
  )
}

function HealthPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['health'],
    queryFn: () => getHealthFn(),
  })
  if (isLoading || !data) {
    return <Spinner />
  }
  const report: HealthReport = data
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8">
      <div>
        <h1 className="text-xl font-semibold">Library health</h1>
        <p className="text-sm text-muted-foreground">
          {report.total} scan records checked. Sorted files leave the scan list,
          so anything listed here is still waiting to be sorted (or needs
          attention).
        </p>
      </div>
      <Section
        title="Missing files"
        description="Scans whose source file no longer exists. They are cleaned up automatically on the next full scan reload."
        paths={report.stale}
        linkToScan={false}
      />
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">
          Duplicate product codes{' '}
          {report.duplicates.length ? `(${report.duplicates.length})` : ''}
        </h2>
        <p className="text-sm text-muted-foreground">
          Several scanned files share the same product code; sorting them all
          would put them in the same target folder.
        </p>
        {report.duplicates.length ? (
          <ul className="divide-y rounded-md border">
            {report.duplicates.map(({ id, paths }) => (
              <li key={id} className="px-3 py-2 text-sm">
                <span className="font-medium">{id}</span>
                {paths.map((scanPath) => (
                  <Link
                    key={scanPath}
                    to="/scan"
                    search={{ path: scanPath }}
                    className="block truncate pl-3 hover:underline"
                    title={scanPath}
                  >
                    {fileName(scanPath)}
                  </Link>
                ))}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">None.</p>
        )}
      </section>
      {report.variantDuplicates.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">
            Same code, different spelling ({report.variantDuplicates.length})
          </h2>
          <p className="text-sm text-muted-foreground">
            These scans only differ in how the product code is written (hyphens,
            separators); they are very likely the same title.
          </p>
          <ul className="divide-y rounded-md border">
            {report.variantDuplicates.map((group) => (
              <li key={group.normalized} className="px-3 py-2 text-sm">
                <span className="font-medium">{group.ids.join(' / ')}</span>
                {group.paths.map((scanPath) => (
                  <Link
                    key={scanPath}
                    to="/scan"
                    search={{ path: scanPath }}
                    className="block truncate pl-3 hover:underline"
                    title={scanPath}
                  >
                    {fileName(scanPath)}
                  </Link>
                ))}
              </li>
            ))}
          </ul>
        </section>
      )}
      <TargetDuplicates entries={report.targetDuplicates} />
      <Section
        title="Missing cover"
        description="No cover image in the merged metadata; sorting will produce a folder without fanart."
        paths={report.missingCover}
      />
      <Section
        title="Missing actresses"
        description="No actress information from any source."
        paths={report.missingActors}
      />
      <Section
        title="Missing title"
        description="No title from any source."
        paths={report.missingTitle}
      />
      <Section
        title="Broken covers"
        description="Cover URLs that no longer answer; re-search the title or pick another candidate from the metadata chooser."
        paths={report.brokenCovers}
      />
      <BrokenActressImages actresses={report.brokenActressImages} />
    </div>
  )
}
