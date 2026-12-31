import { createServerFn } from '@tanstack/react-start'
import { fetchMetadatas, normalizeId } from '@/lib/scanner'

/**
 * Manual metadata search: look up every provider for a product code
 * typed by the user, without needing a file to scan.
 */
export const searchByIdFn = createServerFn({ method: 'GET' })
  .inputValidator((id: string) => id)
  .handler(async ({ data }) => {
    const id = normalizeId(data)
    if (!id) {
      return []
    }
    return fetchMetadatas(id)
  })
