import { describe, expect, it } from 'vitest'
import { pickActressCandidate } from './MinnanoAVActressProvider'

describe('pickActressCandidate', () => {
  it('picks the matching profile among several results', () => {
    const candidate = pickActressCandidate(
      [
        { href: 'actress111.html', name: '杉浦あやか' },
        { href: 'actress320743.html', name: '杉浦みなみ' },
        { href: 'actress222.html', name: '田中みなみ' },
      ],
      '杉浦みなみ',
    )
    expect(candidate?.href).toBe('actress320743.html')
  })

  it('returns the first profile when duplicates repeat it', () => {
    const candidate = pickActressCandidate(
      [
        { href: 'actress320743.html', name: '杉浦みなみ' },
        { href: 'actress320743.html', name: '杉浦みなみ女優情報' },
      ],
      '杉浦みなみ',
    )
    expect(candidate?.href).toBe('actress320743.html')
  })

  it('matches when the displayed name contains the searched name', () => {
    const candidate = pickActressCandidate(
      [{ href: 'actress320743.html', name: '杉浦みなみ女優情報' }],
      '杉浦みなみ',
    )
    expect(candidate?.href).toBe('actress320743.html')
  })

  it('omits results whose name does not correspond', () => {
    const candidate = pickActressCandidate(
      [
        { href: 'actress111.html', name: '杉浦あやか' },
        { href: 'actress222.html', name: '田中みなみ' },
      ],
      '杉浦みなみ',
    )
    expect(candidate).toBeUndefined()
  })

  it('returns undefined for an empty result list', () => {
    expect(pickActressCandidate([], '杉浦みなみ')).toBeUndefined()
  })
})
