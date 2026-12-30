import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { listDirectory } from './scanner'

describe('listDirectory', () => {
  let dir: string

  beforeEach(async () => {
    dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'list-dir-'))
    await fs.promises.mkdir(path.join(dir, 'Sub Folder'))
    await fs.promises.mkdir(path.join(dir, 'another'))
    await fs.promises.writeFile(path.join(dir, 'movie.mp4'), '')
    await fs.promises.writeFile(path.join(dir, 'clip.MKV'), '')
    await fs.promises.writeFile(path.join(dir, 'notes.txt'), '')
  })

  afterEach(async () => {
    await fs.promises.rm(dir, { recursive: true, force: true })
  })

  it('lists folders first, then video files only', () => {
    const entries = listDirectory(dir)
    expect(entries.map((e) => [e.name, e.type])).toEqual([
      ['another', 'dir'],
      ['Sub Folder', 'dir'],
      ['clip.MKV', 'file'],
      ['movie.mp4', 'file'],
    ])
  })

  it('builds full paths for entries', () => {
    const entries = listDirectory(dir)
    expect(entries[0].path).toBe(path.join(dir, 'another'))
  })
})
