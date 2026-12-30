import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { moveFile } from './move-file'

describe('moveFile', () => {
  let dir: string
  let src: string
  let dest: string

  beforeEach(async () => {
    dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'move-file-'))
    src = path.join(dir, 'source.mp4')
    dest = path.join(dir, 'dest.mp4')
    await fs.promises.writeFile(src, 'video-data')
  })

  afterEach(async () => {
    vi.restoreAllMocks()
    await fs.promises.rm(dir, { recursive: true, force: true })
  })

  it('moves the file and removes the source', async () => {
    await moveFile(src, dest)
    await expect(fs.promises.readFile(dest, 'utf8')).resolves.toBe('video-data')
    await expect(fs.promises.stat(src)).rejects.toMatchObject({
      code: 'ENOENT',
    })
  })

  it('falls back to copy then delete across volumes (EXDEV)', async () => {
    vi.spyOn(fs.promises, 'rename').mockRejectedValueOnce(
      Object.assign(new Error('cross-device link'), { code: 'EXDEV' }),
    )
    await moveFile(src, dest)
    await expect(fs.promises.readFile(dest, 'utf8')).resolves.toBe('video-data')
    await expect(fs.promises.stat(src)).rejects.toMatchObject({
      code: 'ENOENT',
    })
  })

  it('propagates other rename errors and keeps the source', async () => {
    vi.spyOn(fs.promises, 'rename').mockRejectedValueOnce(
      Object.assign(new Error('permission denied'), { code: 'EPERM' }),
    )
    await expect(moveFile(src, dest)).rejects.toMatchObject({ code: 'EPERM' })
    await expect(fs.promises.readFile(src, 'utf8')).resolves.toBe('video-data')
    await expect(fs.promises.stat(dest)).rejects.toMatchObject({
      code: 'ENOENT',
    })
  })
})
