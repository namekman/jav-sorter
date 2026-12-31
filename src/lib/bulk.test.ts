import { describe, expect, it } from 'vitest'
import { applyProviderCandidate, bulkApplyProvider } from './bulk'
import type { ScanResult } from './scanner'

const scan = (path: string, withCandidate: boolean): ScanResult => ({
  path,
  currentMetadata: { id: 'ABC-123', title: 'Current', maker: 'Keep' },
  metadatas: withCandidate
    ? [
        {
          sourceProvider: 'dmm-ja',
          metadata: { id: 'ABC-123', title: 'DMM title', rating: 4.5 },
        },
        {
          sourceProvider: 'mgs-ja',
          metadata: { id: 'ABC-123', series: 'Series' },
        },
      ]
    : [],
})

describe('bulk provider apply', () => {
  it("merges the chosen provider's candidate over the current metadata", () => {
    const result = applyProviderCandidate(scan('/a.mp4', true), 'dmm-ja')
    expect(result?.title).toBe('DMM title')
    expect(result?.rating).toBe(4.5)
    expect(result?.maker).toBe('Keep')
  })

  it('returns undefined when the provider has no candidate', () => {
    expect(applyProviderCandidate(scan('/a.mp4', true), 'fd2')).toBeUndefined()
    expect(
      applyProviderCandidate(scan('/b.mp4', false), 'dmm-ja'),
    ).toBeUndefined()
  })

  it('only updates selected scans that have the candidate', () => {
    const scans = [
      scan('/a.mp4', true),
      scan('/b.mp4', false),
      scan('/c.mp4', true),
    ]
    const updates = bulkApplyProvider(
      scans,
      new Set(['/a.mp4', '/b.mp4']),
      'dmm-ja',
    )
    expect(updates.map((u) => u.path)).toEqual(['/a.mp4'])
  })
})
