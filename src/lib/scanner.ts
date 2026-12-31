import path from 'node:path'
import fs from 'node:fs'
import { compact, mergeWith, sortBy, uniq, uniqBy } from 'lodash-es'
import { fc2Providers, providers } from '../providers/repository'
import { searchActress } from './actress-store'
import { getConfig } from './config'
import { recordProviderResult } from './provider-stats'
import { queueLog } from './queue-log'
import { saveScan } from './scan-repository'
import type { Media } from '../model/Media'
import type { Metadata } from '../model/Metadata'
import type { Actor } from '../model/Actor'

const extensions = ['.mp4', '.mkv', '.avi', '.wmv']

export type ScanResult = {
  path: string
  metadatas: {
    sourceProvider: string
    metadata: Metadata
  }[]
  currentMetadata: Metadata
}

/**
 * Release-group suffixes appended to file names (e.g. `-ub`, `-ubw`).
 * They are not part of the product code, and keeping them makes most
 * provider searches fail.
 */
const releaseSuffix = /[-_](?:UBW|UB)$/

/** Normalizes a product code typed or derived from a file name. */
export const normalizeId = (raw: string) =>
  raw.trim().toLocaleUpperCase().replace(releaseSuffix, '')

export const getId = (filePath: string) => {
  const fileName = path.basename(filePath)
  const name = normalizeId(fileName.slice(0, fileName.lastIndexOf('.')))
  if (/^(.*)[A-Z]$/.exec(name)) {
    return name.slice(0, -1)
  }
  return name
}

export const mergeMetadata = (metadatas: { metadata: Metadata }[]) => {
  return mergeWith(
    {},
    ...metadatas.map((m) => m.metadata),
    (objValue: unknown, srcValue: unknown, key: string) => {
      if (typeof srcValue === 'number' && isNaN(srcValue)) {
        return objValue
      }
      if (
        key === 'cover' &&
        typeof srcValue === 'string' &&
        typeof objValue === 'string'
      ) {
        return objValue.includes('_cover.jpg') ? srcValue : objValue
      }
      if (Array.isArray(srcValue) || Array.isArray(objValue)) {
        return uniq([
          ...((srcValue ?? []) as unknown[]),
          ...((objValue ?? []) as unknown[]),
        ])
      }
      if (
        key === 'id' &&
        typeof srcValue === 'string' &&
        typeof objValue === 'string'
      ) {
        return srcValue.length > objValue.length ? srcValue : objValue
      }
    },
  )
}

const hasValue = (value: unknown) =>
  value !== undefined &&
  value !== null &&
  value !== '' &&
  !(typeof value === 'number' && Number.isNaN(value)) &&
  !(Array.isArray(value) && value.length === 0)

/**
 * Applies the configured per-field source priorities on top of the
 * default merge: for each field with an ordered provider list, the
 * value comes from the first listed provider that produced one.
 * Fields without a configured priority keep the merged value.
 */
export const applyFieldPriorities = (
  metadatas: { sourceProvider: string; metadata: Metadata }[],
  merged: Metadata,
  priorities: Partial<Record<string, string[]>> | undefined,
) => {
  if (!priorities) {
    return merged
  }
  const result = { ...merged }
  for (const [field, providerNames] of Object.entries(priorities)) {
    if (!providerNames?.length) {
      continue
    }
    const winner = providerNames
      .map((name) => metadatas.find((entry) => entry.sourceProvider === name))
      .find(
        (entry) => entry && hasValue(entry.metadata[field as keyof Metadata]),
      )
    if (winner) {
      ;(result as Record<string, unknown>)[field] =
        winner.metadata[field as keyof Metadata]
    }
  }
  return result
}

export const complementActresses = async (
  metadata: Metadata | undefined,
  actresses: Actor[],
) =>
  metadata && {
    ...metadata,
    actors: uniqBy(
      await Promise.all(
        metadata.actors
          ?.filter((actor) => !actor.jpName.startsWith('—'))
          .map(
            async (actor) => (await searchActress(actor, actresses)) ?? actor,
          ) ?? [],
      ),
      'jpName',
    ),
  }

/**
 * Fetches candidate metadata for a product code from every applicable
 * provider. Keep track of which provider produced each record: the
 * metadata chooser displays it, and nothing downstream could recover
 * it from the merged result.
 */
export const fetchMetadatas = async (id: string) => {
  const isFC2 = id.startsWith('FC2')
  const disabled = (() => {
    try {
      return new Set(getConfig().disabledProviders ?? [])
    } catch {
      return new Set<string>()
    }
  })()
  const applicable = (isFC2 ? fc2Providers : providers).filter(
    (p) => !disabled.has(p.name),
  )
  // A provider that throws must not sink the whole scan: its failure is
  // recorded for the provider health dashboard and the scan continues
  // with whatever the other providers returned.
  const perProvider = await Promise.all(
    applicable.map(async (p) => {
      const started = Date.now()
      try {
        const list = await p.getCandidates(id)
        const results = await Promise.allSettled(
          list.urls
            .slice(0, 5)
            .map((c) =>
              p
                .getMetadata(c)
                .then((m) => (m && list.part ? { ...m, part: list.part } : m)),
            ),
        )
        const found = results.flatMap((result) =>
          result.status === 'fulfilled' && result.value
            ? [{ sourceProvider: p.name, metadata: result.value }]
            : [],
        )
        const ms = Date.now() - started
        if (ms > 60_000) {
          queueLog(
            `[provider] ${p.name} slow for ${id}: ${ms}ms, ${found.length} result(s)`,
          )
        }
        void recordProviderResult({
          name: p.name,
          ok: true,
          ms,
          results: found.length,
        })
        return found
      } catch (error) {
        const ms = Date.now() - started
        queueLog(
          `[provider] ${p.name} failed for ${id} after ${ms}ms: ${error instanceof Error ? error.message : String(error)}`,
        )
        void recordProviderResult({
          name: p.name,
          ok: false,
          ms,
          results: 0,
          error: error instanceof Error ? error.message : String(error),
        })
        return []
      }
    }),
  )
  return compact(perProvider.flat())
}

export const scanFile = async (
  filePath: string,
  actresses: Actor[],
  idOverride?: string,
) => {
  const id = idOverride ? normalizeId(idOverride) : getId(filePath)
  const candidates = await fetchMetadatas(id)

  const actressList = compact(
    uniqBy(
      candidates.flatMap((c) => c.metadata.actors),
      'jpName',
    ),
  )
  const metadatas = await Promise.all(
    candidates.map(
      async ({ sourceProvider, metadata }, idx) =>
        ({
          sourceProvider,
          metadata: await complementActresses(
            idx
              ? { ...metadata, actors: [] }
              : { ...metadata, actors: actressList },
            actresses,
          ),
        }) as Media['metadatas'][number],
    ),
  )
  const scanResult = {
    path: filePath,
    currentMetadata: {
      id,
      ...applyFieldPriorities(
        metadatas,
        mergeMetadata([...metadatas]),
        (() => {
          try {
            return getConfig().fieldPriorities
          } catch {
            return undefined
          }
        })(),
      ),
    },
    metadatas,
  } as ScanResult
  saveScan(scanResult)

  return scanResult
}

/**
 * Directory entries, or an empty list when the directory is gone (a
 * stale client can ask for a folder that no longer exists; that must
 * not crash the request).
 */
const readEntries = (
  dir: string,
  opts?: { recursive?: boolean },
): fs.Dirent[] => {
  try {
    return fs.readdirSync(dir, { withFileTypes: true, ...opts })
  } catch (error) {
    if (
      error instanceof Error &&
      'code' in error &&
      (error.code === 'ENOENT' || error.code === 'ENOTDIR')
    ) {
      return []
    }
    throw error
  }
}

/** All video files under a directory, recursively. */
export const listVideoFiles = (dir: string) =>
  readEntries(dir, { recursive: true })
    .filter(
      (file) =>
        file.isFile() &&
        extensions.includes(path.extname(file.name).toLowerCase()),
    )
    .map((file) => path.join(file.parentPath, file.name))

export const scanDirectory = (
  dir: string,
  actresses: Actor[],
  opts?: { recursive?: boolean },
) => {
  const files = readEntries(dir, { recursive: opts?.recursive }).filter(
    (file) => file.isFile() && extensions.includes(path.extname(file.name)),
  )

  return files.map((file) =>
    scanFile(path.join(file.parentPath, file.name), actresses),
  )
}

export const listDirectory = (dir: string) =>
  sortBy(
    readEntries(dir)
      .map((file) => ({
        name: file.name,
        type: file.isDirectory() ? ('dir' as const) : ('file' as const),
        path: path.join(file.parentPath, file.name),
      }))
      // Folders are listed so the explorer can navigate into them;
      // files stay limited to videos.
      .filter(
        (file) =>
          file.type === 'dir' ||
          extensions.includes(path.extname(file.name).toLowerCase()),
      ),
    [(f) => (f.type === 'dir' ? 0 : 1), (f) => f.path.toLocaleLowerCase()],
  )
