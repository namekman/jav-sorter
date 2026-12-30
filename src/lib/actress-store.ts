import fs from 'node:fs'
import { Store } from '@tanstack/store'
import * as csv from 'csv'
import { compact, mergeWith, uniq, uniqBy } from 'lodash-es'
import { actressProviders } from '../providers/repository'
import { thumbsPath } from './config'
import type { Actor } from '@/model/Actor'

export const actressStore = new Store<Actor[]>([])

export const searchSelector = (query: string) => (actors: Actor[]) => {
  // search aliases
  const actor = actors.find(
    ({ aliases }) =>
      aliases?.length && aliases.some((alias) => alias === query),
  )
  if (actor) {
    return [actor]
  }
  return actors.filter(
    ({ jpName, enName }) => jpName === query || enName === query,
  )
}

export const fuzzyActressSearch = (query: string, actors: Actor[]) => {
  const needle = query.toLowerCase()
  const includes = (value: string | undefined) =>
    value?.toLowerCase().includes(needle) ?? false
  return actors.filter(
    (actor) =>
      includes(actor.enName) ||
      includes(actor.jpName) ||
      (actor.aliases?.some((alias) => includes(alias)) ?? false),
  )
}

export const searchActress = async (
  actor: Partial<Actor>,
  actors?: Actor[],
) => {
  if (!actors) {
    actors = await fetchActresses()
  }
  if (/[0-9？]/.test(actor.jpName ?? '')) {
    return
  }
  if (actor.jpName?.includes('（')) {
    actor.jpName = actor.jpName.split('（')[0]
  }
  let result: Actor | undefined
  if (actor.jpName) {
    result = searchSelector(actor.jpName)(actors)[0]
  }
  if (!result && actor.enName) {
    result = searchSelector(actor.enName)(actors)[0]
  }
  if (!result) {
    const infos = compact(
      (
        await Promise.allSettled(
          actressProviders.map((provider) => provider.getInfo(actor)),
        )
      )
        .filter((a) => a.status === 'fulfilled')
        .map((a) => a.value),
    )
    if (infos.length) {
      const actress = mergeWith(
        {},
        ...infos,
        (objValue: unknown, srcValue: unknown) => {
          if (Array.isArray(srcValue) || Array.isArray(objValue)) {
            return uniq([
              ...((srcValue ?? []) as Array<unknown>),
              ...((objValue ?? []) as Array<unknown>),
            ])
          }
        },
      )
      result = syncRepository(actress, actors)
    }
  }

  return result
}

export const saveActors = (actors: Actor[]) => {
  const list = uniqBy([...actors].sort(), 'jpName').map((actor) => [
    actor.enName,
    actor.enName?.split(' ').slice(0, -1).join(' ') ?? '',
    actor.enName?.split(' ').slice(-1)[0] ?? '',
    actor.jpName,
    actor.thumbnail,
    actor.aliases?.join('|') ?? '',
  ])
  fs.writeFileSync(thumbsPath, list.map((row) => row.join(',')).join('\n'))
}

export const syncRepository = (actor: Actor, actors: Actor[]) => {
  const related = [...(actor.aliases ?? []), actor.jpName]
    .map((alias) => searchSelector(alias)(actors))
    .find((a) => a.length)?.[0]

  if (related) {
    related.aliases = uniq([
      ...(related.aliases ?? []),
      actor.jpName,
      ...(actor.aliases ?? []),
    ])
  } else {
    actors.push(actor)
  }

  saveActors(actors)

  return related ?? actor
}

// Parsing 12k CSV rows on every scan task was pure overhead: cache the
// parsed list and only re-read when the file changes on disk (which is
// exactly what saveActors does after adding an actress). The cached
// array is shared, matching syncRepository's in-place updates.
let actressCache:
  | { file: string; mtimeMs: number; actors: Promise<Actor[]> }
  | undefined = undefined

export const fetchActresses = (file: string = thumbsPath) => {
  let mtimeMs = -1
  try {
    mtimeMs = fs.statSync(file).mtimeMs
  } catch {
    // Keep the previous behavior for a missing file.
  }
  if (
    actressCache &&
    actressCache.file === file &&
    actressCache.mtimeMs === mtimeMs
  ) {
    return actressCache.actors
  }
  const actors = parseActresses(file)
  actressCache = { file, mtimeMs, actors }
  return actors
}

const parseActresses = (file: string) =>
  new Promise<Actor[]>((resolve) => {
    const actors: Actor[] = []
    const parser = fs
      .createReadStream(file)
      .pipe(csv.parse())
      // .pipe(
      //   csv.transform(([enName, , , jpName, thumbnail, alias]: string[]) => ({
      //     jpName,
      //     enName,
      //     aliases: alias.split('|'),
      //     thumbnail,
      //   })),
      // )
      .on('readable', () => {
        let record: string[]
        while ((record = parser.read()) !== null) {
          actors.push({
            jpName: record[3],
            enName: record[0],
            aliases: compact(record[5]?.split('|')),
            thumbnail: record[4],
          })
        }
      })
      .on('end', () => {
        resolve(actors)
      })
  })
