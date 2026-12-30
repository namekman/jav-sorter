import { createFileRoute } from '@tanstack/react-router'
import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { ArrowUp, Folder, FolderOpen, Home } from 'lucide-react'
import { toast } from 'sonner'
import type { Config } from '@/model/Config'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Spinner } from '@/components/ui/spinner'
import {
  getConfigFn,
  getThumbsCsvFn,
  saveThumbsCsvFn,
  updateConfigFn,
} from '@/server/config'
import { listFiles } from '@/server/sorter'

const getConfigQuery = queryOptions({
  queryKey: ['config'],
  queryFn: getConfigFn,
})

export const Route = createFileRoute('/settings')({
  component: Settings,
  loader: async ({ context }) => {
    const config = await context.queryClient.ensureQueryData(getConfigQuery)
    return { config }
  },
})

const parentOf = (dir: string) => {
  const parent = dir.replace(/[\\/]+$/, '').replace(/[\\/][^\\/]*$/, '')
  if (!parent) {
    return '/'
  }
  return /^[A-Za-z]:$/.test(parent) ? `${parent}\\` : parent
}

const DirectoryBrowser = ({
  initialDir,
  onSelect,
}: {
  initialDir: string
  onSelect: (dir: string) => void
}) => {
  const [open, setOpen] = useState(false)
  const [browsing, setBrowsing] = useState(initialDir)
  const { data, isLoading } = useQuery({
    queryKey: ['settings-dir', browsing],
    queryFn: () => listFiles({ data: browsing }),
    enabled: open,
  })
  const folders = (data ?? []).filter((entry) => entry.type === 'dir')
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) {
          setBrowsing(initialDir)
        }
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="cursor-pointer">
          <FolderOpen /> Browse
        </Button>
      </DialogTrigger>
      <DialogContent className="min-w-xl">
        <DialogHeader>
          <DialogTitle>Choose a directory</DialogTitle>
        </DialogHeader>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            className="cursor-pointer"
            title="Parent folder"
            onClick={() => setBrowsing((dir) => parentOf(dir))}
          >
            <ArrowUp />
          </Button>
          <span className="min-w-0 flex-1 truncate text-sm" title={browsing}>
            {browsing}
          </span>
        </div>
        <ScrollArea className="h-64 rounded-md border">
          {isLoading ? (
            <div className="flex h-full items-center justify-center">
              <Spinner />
            </div>
          ) : folders.length ? (
            folders.map((folder) => (
              <button
                key={folder.path}
                type="button"
                className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left hover:bg-muted"
                onClick={() => setBrowsing(folder.path)}
              >
                <Folder className="shrink-0" />
                <span className="truncate">{folder.name}</span>
              </button>
            ))
          ) : (
            <div className="p-3 text-sm text-muted-foreground">
              No subfolders here.
            </div>
          )}
        </ScrollArea>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </DialogClose>
          <DialogClose asChild>
            <Button type="button" onClick={() => onSelect(browsing)}>
              Use this folder
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const directoryFields: {
  key: keyof Config
  label: string
  description: string
}[] = [
  {
    key: 'sourceDir',
    label: 'Source directory',
    description: 'Where unsorted video files are picked up.',
  },
  {
    key: 'targetDir',
    label: 'Target directory',
    description: 'Where sorted JAV titles are moved to.',
  },
  {
    key: 'fc2TargetDir',
    label: 'FC2 target directory',
    description: 'Where sorted FC2 titles are moved to.',
  },
]

function Settings() {
  const { config } = Route.useLoaderData()
  const queryClient = useQueryClient()
  const [dirs, setDirs] = useState<Config>(config)
  const [savingDirs, setSavingDirs] = useState(false)

  const { data: csvData, isLoading: csvLoading } = useQuery({
    queryKey: ['thumbs-csv'],
    queryFn: () => getThumbsCsvFn(),
  })
  const [csvContent, setCsvContent] = useState<string>()
  const [savingCsv, setSavingCsv] = useState(false)
  useEffect(() => {
    if (csvContent === undefined && csvData !== undefined) {
      setCsvContent(csvData)
    }
  }, [csvData, csvContent])

  const saveDirs = async () => {
    setSavingDirs(true)
    try {
      await updateConfigFn({ data: dirs })
      await queryClient.invalidateQueries({ queryKey: ['config'] })
      toast.success('Directories saved')
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Could not save directories',
      )
    } finally {
      setSavingDirs(false)
    }
  }

  const saveCsv = async () => {
    if (csvContent === undefined) {
      return
    }
    setSavingCsv(true)
    try {
      const result = await saveThumbsCsvFn({ data: csvContent })
      await queryClient.invalidateQueries({ queryKey: ['actresses'] })
      toast.success(`Saved ${result.rows} actress rows`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save CSV')
    } finally {
      setSavingCsv(false)
    }
  }

  const csvDirty = csvContent !== undefined && csvContent !== csvData
  const lineCount = csvContent ? csvContent.split('\n').length : 0

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8">
      <section className="flex flex-col gap-4">
        <div>
          <h2 className="text-lg font-semibold">Directories</h2>
          <p className="text-sm text-muted-foreground">
            The three directories the sorter works with. Changes apply the next
            time the sorter page loads.
          </p>
        </div>
        {directoryFields.map(({ key, label, description }) => (
          <div key={key} className="grid gap-2">
            <Label htmlFor={key}>{label}</Label>
            <div className="flex gap-2">
              <Input
                id={key}
                className="flex-1"
                value={dirs[key]}
                onChange={(e) =>
                  setDirs((current) => ({ ...current, [key]: e.target.value }))
                }
              />
              <DirectoryBrowser
                initialDir={dirs[key]}
                onSelect={(dir) =>
                  setDirs((current) => ({ ...current, [key]: dir }))
                }
              />
            </div>
            <p className="text-xs text-muted-foreground">{description}</p>
          </div>
        ))}
        <div>
          <Button
            type="button"
            className="cursor-pointer"
            disabled={savingDirs}
            onClick={saveDirs}
          >
            {savingDirs ? 'Saving…' : 'Save directories'}
          </Button>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <div>
          <h2 className="text-lg font-semibold">Actress database</h2>
          <p className="text-sm text-muted-foreground">
            Raw editor for <code>config/jvThumbs.csv</code> (enName, family name, given
            name, jpName, thumbnail, aliases). Saving is refused if the content
            is not valid CSV with at least 5 columns per row.
          </p>
        </div>
        {csvLoading || csvContent === undefined ? (
          <Spinner />
        ) : (
          <>
            <Textarea
              className="h-96 font-mono text-xs"
              value={csvContent}
              onChange={(e) => setCsvContent(e.target.value)}
              spellCheck={false}
            />
            <div className="flex items-center gap-3">
              <Button
                type="button"
                className="cursor-pointer"
                disabled={savingCsv || !csvDirty}
                onClick={saveCsv}
              >
                {savingCsv ? 'Saving…' : 'Save CSV'}
              </Button>
              <span className="text-xs text-muted-foreground">
                {lineCount.toLocaleString()} lines
                {csvDirty ? ' · unsaved changes' : ''}
              </span>
            </div>
          </>
        )}
      </section>

      <div>
        <Button
          type="button"
          variant="ghost"
          className="cursor-pointer"
          onClick={() => window.history.back()}
        >
          <Home /> Back
        </Button>
      </div>
    </div>
  )
}
