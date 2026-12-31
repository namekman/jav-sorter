import fs from 'node:fs'
import path from 'node:path'

/**
 * Append-only debug log for the scan/sort queue, written to
 * queue-debug.log in the project root (and mirrored to the console,
 * so Docker logs show it too). Used to diagnose queue stalls: every
 * task start/finish/failure and every executor-level problem lands
 * here with a timestamp.
 */
export const queueLogPath = path.join(process.cwd(), 'queue-debug.log')

export const queueLog = (message: string) => {
  const line = `${new Date().toISOString()} ${message}`
  try {
    fs.appendFileSync(queueLogPath, `${line}\n`)
  } catch {
    // Logging must never break the queue.
  }
  console.log(`[queue] ${message}`)
}
