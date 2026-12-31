import { describe, expect, it } from 'vitest'
import {
  cleanActressAlias,
  pickActressCandidate,
} from './MinnanoAVActressProvider'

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

describe('cleanActressAlias', () => {
  it('drops bracketed annotations like 【旧名】', () => {
    expect(cleanActressAlias('鳥希はな【旧名】')).toBe('鳥希はな')
    expect(cleanActressAlias('鳥希はな【旧名・別名義】')).toBe('鳥希はな')
    expect(cleanActressAlias('名前[注記]')).toBe('名前')
  })

  it('keeps plain aliases untouched', () => {
    expect(cleanActressAlias('鳥越はな')).toBe('鳥越はな')
    expect(cleanActressAlias('  鳥越はな ')).toBe('鳥越はな')
  })

  it('drops parenthetical annotations', () => {
    expect(cleanActressAlias('名前（旧名）')).toBe('名前')
    expect(cleanActressAlias('名前(旧名)')).toBe('名前')
  })
})
