import { describe, expect, it } from 'vitest'
import { FD2Provider } from './FD2Provider'

describe('FD2Provider.getCandidates', () => {
  const provider = new FD2Provider()

  it('builds the article url for a plain id', async () => {
    const { urls } = await provider.getCandidates('5030308')
    expect(urls).toEqual(['https://fd2ppv.cc/articles/5030308/'])
  })

  it('accepts the trailing separator form (5030308_)', async () => {
    const { urls } = await provider.getCandidates('5030308_')
    expect(urls).toEqual(['https://fd2ppv.cc/articles/5030308/'])
  })

  it('accepts a prefixed scan id', async () => {
    const { urls } = await provider.getCandidates('FC2PPV-5030308')
    expect(urls).toEqual(['https://fd2ppv.cc/articles/5030308/'])
  })

  it('parses a part suffix', async () => {
    const { urls, part } = await provider.getCandidates('5030308-1')
    expect(urls).toEqual(['https://fd2ppv.cc/articles/5030308/'])
    expect(part).toBe(1)
  })

  it('returns no urls without digits', async () => {
    const { urls } = await provider.getCandidates('unknown')
    expect(urls).toEqual([])
  })
})
