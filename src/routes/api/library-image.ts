import fs from 'node:fs'
import path from 'node:path'
import { createFileRoute } from '@tanstack/react-router'
import { getConfig } from '@/lib/config'

/**
 * Serves poster images (folder.jpg / fanart.jpg) from sorted library
 * folders. Only folders inside the configured target directories are
 * served, so this cannot be used to read arbitrary files.
 */
export const Route = createFileRoute('/api/library-image')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const folder = new URL(request.url).searchParams.get('folder')
        if (!folder) {
          return new Response('Missing folder', { status: 400 })
        }
        const config = getConfig()
        const targets = [config.targetDir, config.fc2TargetDir].map((dir) =>
          path.resolve(dir),
        )
        const resolved = path.resolve(folder)
        if (
          !targets.some(
            (target) =>
              resolved === target ||
              resolved.startsWith(`${target}${path.sep}`),
          )
        ) {
          return new Response('Folder is not in the library', { status: 403 })
        }
        for (const name of ['folder.jpg', 'fanart.jpg']) {
          const file = path.join(resolved, name)
          if (fs.existsSync(file)) {
            const data = await fs.promises.readFile(file)
            return new Response(new Uint8Array(data), {
              headers: {
                'Content-Type': 'image/jpeg',
                'Cache-Control': 'private, max-age=3600',
              },
            })
          }
        }
        return new Response('No poster', { status: 404 })
      },
    },
  },
})
