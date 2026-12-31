import fs from 'node:fs'
import path from 'node:path'
import { createServerFn } from '@tanstack/react-start'
import { groupBy } from 'lodash-es'
import type { ScanResult } from '@/lib/scanner'
import { ScanTable } from '@/lib/db'
import { getConfig } from '@/lib/config'
import { findBrokenImages } from '@/lib/image-check'
import { serializeToXml } from '@/lib/serializer'

export type HealthReport = {
  total: number
  stale: string[]
  duplicates: { id: string; paths: string[] }[]
  missingCover: string[]
  missingActors: string[]
  missingTitle: string[]
  alreadySorted: string[]
  brokenCovers: string[]
  brokenActressImages: { jpName: string; enName?: string; thumbnail: string }[]
  variantDuplicates: { normalized: string; ids: string[]; paths: string[] }[]
  targetDuplicates: {
    path: string
    id: string
    sourceBytes: number
    targetBytes: number | null
    targetFolder: string
  }[]
}

/**
 * Merges a scan's metadata into the already-sorted copy: rewrites the
 * target folder's NFO from the scan's (presumably better) metadata.
 */
export const writeMetadataToTargetFn = createServerFn({ method: 'POST' })
  .inputValidator((scanPath: string) => scanPath)
  .handler(async ({ data }) => {
    const config = getConfig()
    const row = await ScanTable.findByPk(data)
    const scan = row?.get() as unknown as ScanResult | undefined
    if (!scan?.currentMetadata.id) {
      throw new Error('Scan not found')
    }
    const outDir =
      scan.currentMetadata.type === 'fc2'
        ? config.fc2TargetDir
        : config.targetDir
    const targetFolder = path.join(outDir, scan.currentMetadata.id)
    if (!fs.existsSync(targetFolder)) {
      throw new Error('Target folder no longer exists')
    }
    serializeToXml({ metadata: scan.currentMetadata, outDir: targetFolder })
    return { targetFolder }
  })

export const getHealthFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<HealthReport> => {
    await ScanTable.sync()
    const config = getConfig()
    const scans = (await ScanTable.findAll()).map(
      (row) => row.get() as unknown as ScanResult,
    )
    const existing = scans.filter((scan) => fs.existsSync(scan.path))
    // Image sweep: covers of the listed scans and the thumbnails of
    // the actresses appearing in them (capped, checked in parallel).
    const coverUrls = existing
      .map((scan) => scan.currentMetadata.cover)
      .filter((url): url is string => !!url)
      .slice(0, 300)
    const actressByThumb = new Map<
      string,
      { jpName: string; enName?: string; thumbnail: string }
    >()
    for (const scan of existing) {
      for (const actor of scan.currentMetadata.actors ?? []) {
        if (actor.thumbnail && !actressByThumb.has(actor.thumbnail)) {
          actressByThumb.set(actor.thumbnail, {
            jpName: actor.jpName,
            enName: actor.enName,
            thumbnail: actor.thumbnail,
          })
        }
      }
    }
    const actressThumbs = [...actressByThumb.keys()].slice(0, 300)
    const [brokenCoverUrls, brokenThumbs] = await Promise.all([
      findBrokenImages(coverUrls),
      findBrokenImages(actressThumbs),
    ])
    const brokenCoverSet = new Set(brokenCoverUrls)
    const brokenThumbSet = new Set(brokenThumbs)
    const byId = groupBy(
      existing.filter((scan) => scan.currentMetadata.id),
      (scan) => scan.currentMetadata.id!,
    )
    // Same product code under variant spellings (ABC-123 vs ABC123).
    const normalizeCode = (id: string) =>
      id.toUpperCase().replace(/[^A-Z0-9]/g, '')
    const byNormalized = groupBy(
      existing.filter((scan) => scan.currentMetadata.id),
      (scan) => normalizeCode(scan.currentMetadata.id!),
    )
    const targetDuplicates = existing.flatMap((scan) => {
      const id = scan.currentMetadata.id
      if (!id) {
        return []
      }
      const outDir =
        scan.currentMetadata.type === 'fc2'
          ? config.fc2TargetDir
          : config.targetDir
      const targetFolder = path.join(outDir, id)
      if (!fs.existsSync(targetFolder)) {
        return []
      }
      const targetVideo = fs
        .readdirSync(targetFolder)
        .find((name) =>
          ['.mp4', '.mkv', '.avi', '.wmv'].includes(
            path.extname(name).toLowerCase(),
          ),
        )
      return [
        {
          path: scan.path,
          id,
          sourceBytes: fs.statSync(scan.path).size,
          targetBytes: targetVideo
            ? fs.statSync(path.join(targetFolder, targetVideo)).size
            : null,
          targetFolder,
        },
      ]
    })
    return {
      total: scans.length,
      stale: scans
        .filter((scan) => !fs.existsSync(scan.path))
        .map((scan) => scan.path),
      duplicates: Object.entries(byId)
        .filter(([, group]) => group.length > 1)
        .map(([id, group]) => ({ id, paths: group.map((scan) => scan.path) })),
      missingCover: existing
        .filter((scan) => !scan.currentMetadata.cover)
        .map((scan) => scan.path),
      missingActors: existing
        .filter((scan) => !scan.currentMetadata.actors?.length)
        .map((scan) => scan.path),
      missingTitle: existing
        .filter((scan) => !scan.currentMetadata.title)
        .map((scan) => scan.path),
      alreadySorted: existing
        .filter((scan) => {
          const id = scan.currentMetadata.id
          if (!id) {
            return false
          }
          const outDir =
            scan.currentMetadata.type === 'fc2'
              ? config.fc2TargetDir
              : config.targetDir
          return fs.existsSync(path.join(outDir, id))
        })
        .map((scan) => scan.path),
      brokenCovers: existing
        .filter(
          (scan) =>
            scan.currentMetadata.cover &&
            brokenCoverSet.has(scan.currentMetadata.cover),
        )
        .map((scan) => scan.path),
      brokenActressImages: [...actressByThumb.values()].filter((actress) =>
        brokenThumbSet.has(actress.thumbnail),
      ),
      variantDuplicates: Object.entries(byNormalized)
        .map(([normalized, group]) => ({
          normalized,
          ids: [...new Set(group.map((scan) => scan.currentMetadata.id!))],
          paths: group.map((scan) => scan.path),
        }))
        .filter((group) => group.paths.length > 1 && group.ids.length > 1),
      targetDuplicates,
    }
  },
)
