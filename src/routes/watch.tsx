import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/watch')({
  validateSearch: (search: Record<string, unknown>) => ({
    path: typeof search.path === 'string' ? search.path : '',
  }),
  component: Watch,
})

function Watch() {
  const { path } = Route.useSearch()
  const name = path.split(/[\\/]/).filter(Boolean).pop() ?? path
  if (!path) {
    return <div className="p-4">No video selected.</div>
  }
  return (
    // Fixed to the viewport (over the app shell) so the whole player,
    // title included, always fits on screen without scrollbars.
    <div className="fixed inset-0 flex flex-col gap-2 overflow-hidden bg-black p-2">
      <div className="truncate text-sm text-white" title={path}>
        {name}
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
