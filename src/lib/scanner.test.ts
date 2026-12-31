import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  applyFieldPriorities,
  getId,
  listDirectory,
  listVideoFiles,
  normalizeId,
} from './scanner'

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

  it('applies per-field source priorities over the merged values', () => {
    const metadatas = [
      {
        sourceProvider: 'dmm-ja',
        metadata: {
          title: 'DMM title',
          maker: 'MakerA',
          actors: [{ jpName: 'A' }],
        },
      },
      {
        sourceProvider: 'shiroutoname',
        metadata: { title: '', actors: [{ jpName: 'B' }] },
      },
      {
        sourceProvider: 'mgs-ja',
        metadata: { series: 'SeriesC' },
      },
    ]
    const merged = {
      title: 'DMM title',
      maker: 'MakerA',
      series: 'SeriesC',
      actors: [{ jpName: 'A' }, { jpName: 'B' }],
    }
    const result = applyFieldPriorities(metadatas, merged, {
      title: ['mgs-ja', 'dmm-ja'],
      actors: ['shiroutoname', 'dmm-ja'],
    })
    // mgs-ja has no title, so dmm-ja wins; shiroutoname's actors replace
    // the union; unconfigured fields keep the merged value.
    expect(result.title).toBe('DMM title')
    expect(result.actors).toEqual([{ jpName: 'B' }])
    expect(result.series).toBe('SeriesC')
    expect(result.maker).toBe('MakerA')
  })

  it('leaves the merge untouched without priorities', () => {
    const merged = { title: 'X' }
    expect(applyFieldPriorities([], merged, undefined)).toBe(merged)
  })

  it('collects video files recursively', async () => {
    await fs.promises.writeFile(path.join(dir, 'Sub Folder', 'nested.mp4'), '')
    const videos = listVideoFiles(dir).sort()
    expect(videos).toEqual(
      [
        path.join(dir, 'Sub Folder', 'nested.mp4'),
        path.join(dir, 'clip.MKV'),
        path.join(dir, 'movie.mp4'),
      ].sort(),
    )
  })

  it('strips release suffixes from file names when deriving the id', () => {
    expect(getId('/videos/ABC-123-ub.mp4')).toBe('ABC-123')
    expect(getId('/videos/ABC-123-UBW.mp4')).toBe('ABC-123')
    expect(getId('/videos/abc-123-Ubw.mkv')).toBe('ABC-123')
    expect(getId('/videos/FC2-PPV-1234567-ub.mp4')).toBe('FC2-PPV-1234567')
    expect(getId('/videos/ABC-123.mp4')).toBe('ABC-123')
    expect(normalizeId(' abc-123-ubw ')).toBe('ABC-123')
  })

  it('returns an empty list for a directory that no longer exists', () => {
    expect(listDirectory(path.join(dir, 'deleted-folder'))).toEqual([])
    expect(listVideoFiles(path.join(dir, 'deleted-folder'))).toEqual([])
  })

  it('builds full paths for entries', () => {
    const entries = listDirectory(dir)
    expect(entries[0].path).toBe(path.join(dir, 'another'))
  })
})
