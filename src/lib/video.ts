import path from 'node:path'

const contentTypes: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mkv': 'video/x-matroska',
  '.mov': 'video/quicktime',
  '.avi': 'video/x-msvideo',
  '.wmv': 'video/x-ms-wmv',
}

export const videoContentType = (filePath: string) =>
  contentTypes[path.extname(filePath).toLowerCase()] ??
  'application/octet-stream'

export const isVideoPath = (filePath: string) =>
  path.extname(filePath).toLowerCase() in contentTypes

export type ByteRange = { start: number; end: number }

/**
 * Parses an HTTP Range header against a file size. Returns:
 * - undefined when there is no (usable) range: serve the whole file
 * - null when the range is unsatisfiable: answer 416
 * - the inclusive byte range to stream otherwise
 */
export const parseRange = (
  header: string | null,
  size: number,
): ByteRange | null | undefined => {
  if (!header) {
    return undefined
  }
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim())
  if (!match || (!match[1] && !match[2])) {
    return undefined
  }
  if (!match[1]) {
    // Suffix range: the last N bytes.
    const suffix = Number(match[2])
    if (suffix === 0) {
      return null
    }
    return { start: Math.max(0, size - suffix), end: size - 1 }
  }
  const start = Number(match[1])
  if (start >= size) {
    return null
  }
  const end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1
  if (end < start) {
    return null
  }
  return { start, end }
}
