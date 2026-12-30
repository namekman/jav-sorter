import { describe, expect, it } from 'vitest'
import { refererForImage } from './downloader'

describe('refererForImage', () => {
  it('forces the FD2 referer for xximgs.cc images', () => {
    expect(
      refererForImage('https://xximgs.cc/uploads/2653/6b33c575f3e74785.webp'),
    ).toBe('https://fd2ppv.cc/')
  })

  it('forces the FD2 referer for xximgs.cc subdomains', () => {
    expect(refererForImage('https://img.xximgs.cc/a/b.webp')).toBe(
      'https://fd2ppv.cc/',
    )
  })

  it('sends no referer for other hosts', () => {
    expect(
      refererForImage('https://pics.dmm.co.jp/digital/video/x/xjp.jpg'),
    ).toBeUndefined()
    expect(refererForImage('https://notxximgs.cc/a.webp')).toBeUndefined()
  })

  it('sends no referer for unparseable values', () => {
    expect(refererForImage('not a url')).toBeUndefined()
  })
})
