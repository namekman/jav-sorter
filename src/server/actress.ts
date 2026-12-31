import { createServerFn } from '@tanstack/react-start'
import type { Actor } from '@/model/Actor'
import {
  fetchActresses,
  fuzzyActressSearch,
  refreshActressThumbnail,
} from '@/lib/actress-store'

export const fetchActressFn = createServerFn({ method: 'GET' })
  .inputValidator((query: string) => query)
  .handler(async ({ data }) => {
    if (data.length < 2) {
      return []
    }
    const actresses = await fetchActresses()
    return fuzzyActressSearch(data, actresses)
  })

export const fetchActressesFn = createServerFn({ method: 'GET' }).handler(() =>
  fetchActresses(),
)

/**
 * Finds a new image for an actress whose stored thumbnail went down
 * and persists it to config/jvThumbs.csv.
 */
export const refreshActressImageFn = createServerFn({ method: 'POST' })
  .inputValidator((actor: Partial<Actor>) => actor)
  .handler(async ({ data }) => refreshActressThumbnail(data))
