import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Eye, EyeOff, ImageOff, Play } from 'lucide-react'
import type { LibraryItem } from '@/server/library'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { listSortedFn, setWatchedFn } from '@/server/library'

export const Route = createFileRoute('/library')({
  component: LibraryPage,
})

const PosterCard = ({ item }: { item: LibraryItem }) => {
  const queryClient = useQueryClient()
  const [watched, setWatched] = useState(item.watched)
  const toggleWatched = async () => {
    const next = !watched
    setWatched(next)
    await setWatchedFn({ data: { folder: item.folder, watched: next } })
    void queryClient.invalidateQueries({ queryKey: ['library'] })
  }
  return (
    <div className="flex flex-col overflow-hidden rounded-md border">
      <div className="relative aspect-[2/3] bg-muted">
        {item.hasPoster ? (
          <img
            src={`/api/library-image?folder=${encodeURIComponent(item.folder)}`}
            alt={item.title ?? item.id}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-muted-foreground">
            <ImageOff className="h-8 w-8" />
            <span className="text-xs">no poster</span>
          </div>
        )}
        {item.videoPath && (
          <Button
            size="sm"
            variant="secondary"
            className="absolute right-2 top-2 cursor-pointer"
            title="Preview in a new tab"
            onClick={() =>
              window.open(
                `/watch?path=${encodeURIComponent(item.videoPath!)}`,
                '_blank',
                'noopener,noreferrer',
              )
            }
          >
            <Play />
          </Button>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-2">
        <span className="truncate text-sm font-medium" title={item.title}>
          {item.title ?? item.id}
        </span>
        <span className="text-xs text-muted-foreground">
          {item.id} · {item.type === 'fc2' ? 'FC2' : 'JAV'}
        </span>
        <Button
          variant={watched ? 'secondary' : 'outline'}
          size="sm"
          className="mt-auto cursor-pointer"
          onClick={() => void toggleWatched()}
        >
          {watched ? <Eye /> : <EyeOff />}
          {watched ? 'Watched' : 'Mark watched'}
        </Button>
      </div>
    </div>
  )
}

function LibraryPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['library'],
    queryFn: () => listSortedFn(),
  })
  const [search, setSearch] = useState('')
  const [watchedFilter, setWatchedFilter] = useState<
    'all' | 'watched' | 'unwatched'
  >('all')
  const items = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return (data ?? []).filter((item) => {
      if (watchedFilter === 'watched' && !item.watched) return false
      if (watchedFilter === 'unwatched' && item.watched) return false
      if (!needle) return true
      return (
        item.id.toLowerCase().includes(needle) ||
        (item.title?.toLowerCase().includes(needle) ?? false)
      )
    })
  }, [data, search, watchedFilter])

  if (isLoading) {
    return <Spinner />
  }
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-xl font-semibold">Sorted library</h1>
        <span className="text-xs text-muted-foreground">
          {items.length} of {data?.length ?? 0} titles
        </span>
        <span className="flex-1" />
        <Input
          className="h-9 w-64"
          placeholder="Search by code or title…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select
          value={watchedFilter}
          onValueChange={(value) =>
            setWatchedFilter(value as typeof watchedFilter)
          }
        >
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="unwatched">Unwatched</SelectItem>
            <SelectItem value="watched">Watched</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {items.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
          {items.map((item) => (
            <PosterCard key={item.folder} item={item} />
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Nothing sorted yet, or nothing matches the filter.
        </p>
      )}
    </div>
  )
}
