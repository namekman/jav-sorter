import { describe, expect, it } from 'vitest'
import { applyThumbnailUpdate } from './actress-store'
import type { Actor } from '@/model/Actor'

describe('applyThumbnailUpdate', () => {
  const actors: Actor[] = [
    { jpName: '杉浦みなみ', enName: 'Minami Sugiura', thumbnail: 'old.jpg' },
    { jpName: '別名テスト', aliases: ['旧芸名'], thumbnail: 'other.jpg' },
  ]

  it('replaces the thumbnail of the actress matched by jpName', () => {
    const updated = applyThumbnailUpdate(
      actors,
      { jpName: '杉浦みなみ' },
      'new.jpg',
    )
    expect(updated?.thumbnail).toBe('new.jpg')
    expect(actors[0].thumbnail).toBe('new.jpg')
  })

  it('matches through aliases', () => {
    const updated = applyThumbnailUpdate(actors, { jpName: '旧芸名' }, 'a.jpg')
    expect(updated?.jpName).toBe('別名テスト')
  })

  it('returns undefined when nobody matches', () => {
    expect(
      applyThumbnailUpdate(actors, { jpName: '存在しない' }, 'x.jpg'),
    ).toBeUndefined()
  })
})
