import fs from 'node:fs'
import path from 'node:path'
import { downloadAssets } from './downloader'
import { serializeToXml } from './serializer'
import { removeScan } from './scan-repository'
import { moveFile } from './move-file'
import type { Media } from '@/model/Media'

export const sortFile = async (params: { media: Media; outDir: string }) => {
  const dir = path.join(params.outDir, params.media.currentMetadata.id!)
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir)
  }
  await downloadAssets({
    metadata: params.media.currentMetadata,
    outDir: dir,
  })
  serializeToXml({ metadata: params.media.currentMetadata, outDir: dir })

  const dest = path.join(
    dir,
    `${params.media.currentMetadata.id!}${params.media.currentMetadata.part ? `-pt${params.media.currentMetadata.part}` : ''}${path.extname(params.media.path)}`,
  )
  await moveFile(params.media.path, dest)
  removeScan(params.media.path)
  return dest
}
