/**
 * Finds which of the given image URLs no longer answer. Requests run
 * with a small concurrency cap so a sweep over many scans stays polite.
 */
export const findBrokenImages = async (
  urls: string[],
  opts?: { timeoutMs?: number; concurrency?: number },
): Promise<string[]> => {
  const timeoutMs = opts?.timeoutMs ?? 5000
  const concurrency = opts?.concurrency ?? 8
  const unique = [...new Set(urls.filter(Boolean))]
  const broken: string[] = []
  let index = 0
  const worker = async () => {
    while (index < unique.length) {
      const url = unique[index++]
      try {
        const response = await fetch(url, {
          signal: AbortSignal.timeout(timeoutMs),
          headers: { Range: 'bytes=0-0' },
        })
        // Drain nothing: we only care whether the host answers.
        await response.body?.cancel().catch(() => {})
        if (!response.ok && response.status !== 206) {
          broken.push(url)
        }
      } catch {
        broken.push(url)
      }
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(concurrency, unique.length) }, worker),
  )
  return broken
}
