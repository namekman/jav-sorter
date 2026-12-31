import fs from 'node:fs'
import path from 'node:path'
import { createServerFn } from '@tanstack/react-start'
import { getConfig } from '@/lib/config'
import { WatchedTable } from '@/lib/db'

export type LibraryItem = {
  folder: string
  id: string
  title?: string
  type: 'jav' | 'fc2'
  videoPath?: string
  hasPoster: boolean
  watched: boolean
}

const videoExtensions = ['.mp4', '.mkv', '.avi', '.wmv']

const unescapeXml = (text: string) =>
  text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')

/** Reads the display title out of a sorted folder's NFO file. */
export const titleFromNfo = (xml: string) => {
  const match = /<originalTitle>([\s\S]*?)<\/originalTitle>/.exec(xml)
  const title = match ? unescapeXml(match[1].trim()) : undefined
  return title || undefined
}

const listTarget = (
  targetDir: string,
  type: 'jav' | 'fc2',
  watched: Set<string>,
) => {
  if (!fs.existsSync(targetDir)) {
    return []
  }
  return fs
    .readdirSync(targetDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry): LibraryItem[] => {
      const folder = path.join(targetDir, entry.name)
      const files = fs.readdirSync(folder)
      const video = files.find((name) =>
        videoExtensions.includes(path.extname(name).toLowerCase()),
      )
      const nfo = files.find((name) => name.endsWith('.nfo'))
      const title = nfo
        ? titleFromNfo(fs.readFileSync(path.join(folder, nfo), 'utf8'))
        : undefined
      return [
        {
          folder,
          id: entry.name,
          title,
          type,
          videoPath: video ? path.join(folder, video) : undefined,
          hasPoster:
            files.includes('folder.jpg') || files.includes('fanart.jpg'),
          watched: watched.has(folder),
        },
      ]
    })
}

/** The already-sorted library: one entry per target folder. */
export const listSortedFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<LibraryItem[]> => {
    const config = getConfig()
    await WatchedTable.sync()
    const watched = new Set(
      (await WatchedTable.findAll()).map((row) => row.get().folder),
    )
    return [
      ...listTarget(config.targetDir, 'jav', watched),
      ...listTarget(config.fc2TargetDir, 'fc2', watched),
    ].sort((a, b) => a.id.localeCompare(b.id))
  },
)

export const isWatchedFn = createServerFn({ method: 'GET' })
  .inputValidator((folder: string) => folder)
  .handler(async ({ data }) => {
    await WatchedTable.sync()
    return !!(await WatchedTable.findByPk(data))
  })

export const setWatchedFn = createServerFn({ method: 'POST' })
  .inputValidator((data: { folder: string; watched: boolean }) => data)
  .handler(async ({ data }) => {
    await WatchedTable.sync()
    if (data.watched) {
      await WatchedTable.upsert({ folder: data.folder, at: Date.now() })
    } else {
      await WatchedTable.destroy({ where: { folder: data.folder } })
    }
    return { folder: data.folder, watched: data.watched }
  })
