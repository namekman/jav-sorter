import { describe, expect, it } from 'vitest'
import { isVideoPath, parseRange, videoContentType } from './video'

describe('parseRange', () => {
  it('returns undefined without a range header', () => {
    expect(parseRange(null, 1000)).toBeUndefined()
    expect(parseRange('items=0-10', 1000)).toBeUndefined()
  })

  it('parses a closed range', () => {
    expect(parseRange('bytes=100-199', 1000)).toEqual({ start: 100, end: 199 })
  })

  it('parses an open-ended range', () => {
    expect(parseRange('bytes=900-', 1000)).toEqual({ start: 900, end: 999 })
  })

  it('parses a suffix range', () => {
    expect(parseRange('bytes=-100', 1000)).toEqual({ start: 900, end: 999 })
  })

  it('clamps the end to the file size', () => {
    expect(parseRange('bytes=0-99999', 1000)).toEqual({ start: 0, end: 999 })
  })

  it('rejects ranges starting past the end of the file', () => {
    expect(parseRange('bytes=1000-', 1000)).toBeNull()
    expect(parseRange('bytes=-0', 1000)).toBeNull()
  })
})

describe('videoContentType / isVideoPath', () => {
  it('maps known video extensions', () => {
    expect(videoContentType('D:\\src\\movie.MP4')).toBe('video/mp4')
    expect(videoContentType('/data/movie.mkv')).toBe('video/x-matroska')
    expect(videoContentType('/data/movie.webm')).toBe('video/webm')
  })

  it('recognizes only video extensions', () => {
    expect(isVideoPath('/data/movie.mp4')).toBe(true)
    expect(isVideoPath('/data/notes.txt')).toBe(false)
    expect(videoContentType('/data/notes.txt')).toBe('application/octet-stream')
  })
})
