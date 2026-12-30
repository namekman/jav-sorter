import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { fetchActresses, fuzzyActressSearch } from './actress-store'

describe('fetchActresses caching', () => {
  let dir: string
  let file: string

  const row = (enName: string, jpName: string) =>
    `${enName},${enName.split(' ')[0]},${enName.split(' ')[1] ?? ''},${jpName},https://example.com/${jpName}.jpg,`

  beforeEach(async () => {
    dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'actresses-'))
    file = path.join(dir, 'actresses.csv')
    await fs.promises.writeFile(file, row('Sugiura Minami', '杉浦みなみ'))
  })

  afterEach(async () => {
    await fs.promises.rm(dir, { recursive: true, force: true })
  })

  it('parses the csv into actors', async () => {
    const actors = await fetchActresses(file)
    expect(actors).toHaveLength(1)
    expect(actors[0]).toMatchObject({
      jpName: '杉浦みなみ',
      enName: 'Sugiura Minami',
    })
  })

  it('returns the cached list while the file is unchanged', async () => {
    const first = await fetchActresses(file)
    const second = await fetchActresses(file)
    expect(second).toBe(first)
  })

  it('searches actresses case-insensitively', async () => {
    const actors = await fetchActresses(file)
    expect(fuzzyActressSearch('sugiura', actors)).toHaveLength(1)
    expect(fuzzyActressSearch('SUGIURA MINAMI', actors)).toHaveLength(1)
    expect(fuzzyActressSearch('SuGiUrA', actors)).toHaveLength(1)
    expect(fuzzyActressSearch('杉浦', actors)).toHaveLength(1)
    expect(fuzzyActressSearch('nobody', actors)).toHaveLength(0)
  })

  it('re-reads the file after it changes', async () => {
    const first = await fetchActresses(file)
    await fs.promises.writeFile(
      file,
      [
        row('Sugiura Minami', '杉浦みなみ'),
        row('Yukimura Miki', '幸村泉希'),
      ].join('\n'),
    )
    // Ensure the mtime visibly moves even on coarse filesystems.
    const now = new Date(Date.now() + 2000)
    await fs.promises.utimes(file, now, now)
    const second = await fetchActresses(file)
    expect(second).not.toBe(first)
    expect(second.map((a) => a.jpName)).toEqual(['杉浦みなみ', '幸村泉希'])
  })
})
