import fs from 'node:fs'
import { Readable } from 'node:stream'
import { createFileRoute } from '@tanstack/react-router'
import { isVideoPath, parseRange, videoContentType } from '@/lib/video'

// Streams a local video file to the browser player with HTTP range
// support, so multi-GB files start instantly and stay seekable.
export const Route = createFileRoute('/api/video')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const filePath = new URL(request.url).searchParams.get('path')
        if (!filePath || !isVideoPath(filePath)) {
          return new Response('Not a video file', { status: 400 })
        }
        const stat = await fs.promises.stat(filePath).catch(() => undefined)
        if (!stat?.isFile()) {
          return new Response('File not found', { status: 404 })
        }
        const range = parseRange(request.headers.get('range'), stat.size)
        if (range === null) {
          return new Response(null, {
            status: 416,
            headers: { 'Content-Range': `bytes */${stat.size}` },
          })
        }
        const headers = {
          'Content-Type': videoContentType(filePath),
          'Accept-Ranges': 'bytes',
        }
        if (!range) {
          return new Response(
            Readable.toWeb(fs.createReadStream(filePath)) as BodyInit,
            {
              headers: {
                ...headers,
                'Content-Length': String(stat.size),
              },
            },
          )
        }
        return new Response(
          Readable.toWeb(
            fs.createReadStream(filePath, {
              start: range.start,
              end: range.end,
            }),
          ) as BodyInit,
          {
            status: 206,
            headers: {
              ...headers,
              'Content-Range': `bytes ${range.start}-${range.end}/${stat.size}`,
              'Content-Length': String(range.end - range.start + 1),
            },
          },
        )
      },
    },
  },
})
