import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { isWatchedFn, setWatchedFn } from '@/server/library'

export const Route = createFileRoute('/watch')({
  validateSearch: (search: Record<string, unknown>) => ({
    path: typeof search.path === 'string' ? search.path : '',
  }),
  component: Watch,
})

function Watch() {
  const { path } = Route.useSearch()
  const name = path.split(/[\\/]/).filter(Boolean).pop() ?? path
  const folder = path.split(/[\\/]/).slice(0, -1).join('\\')
  const { data } = useQuery({
    queryKey: ['watched', folder],
    queryFn: () => isWatchedFn({ data: folder }),
    enabled: !!path,
  })
  const [watched, setWatched] = useState(false)
  useEffect(() => {
    setWatched(!!data)
  }, [data])
  if (!path) {
    return <div className="p-4">No video selected.</div>
  }
  return (
    // Fixed to the viewport (over the app shell) so the whole player,
    // title included, always fits on screen without scrollbars. The
    // z-index puts it above the mobile bottom navigation (z-40), which
    // would otherwise cover the video controls on this screen.
    <div className="fixed inset-0 z-50 flex flex-col gap-2 overflow-hidden bg-black p-2">
      <div className="flex items-center gap-2">
        <div
          className="min-w-0 flex-1 truncate text-sm text-white"
          title={path}
        >
          {name}
        </div>
        <button
          type="button"
          className="flex shrink-0 cursor-pointer items-center gap-1 rounded bg-white/10 px-2 py-1 text-xs text-white hover:bg-white/20"
          onClick={async () => {
            const next = !watched
            setWatched(next)
            await setWatchedFn({ data: { folder, watched: next } })
          }}
        >
          {watched ? (
            <Eye className="h-4 w-4" />
          ) : (
            <EyeOff className="h-4 w-4" />
          )}
          {watched ? 'Watched' : 'Mark watched'}
        </button>
      </div>
      <video
        className="min-h-0 w-full flex-1 object-contain"
        controls
        autoPlay
        src={`/api/video?path=${encodeURIComponent(path)}`}
      >
        This browser cannot play this video format.
      </video>
    </div>
  )
}
