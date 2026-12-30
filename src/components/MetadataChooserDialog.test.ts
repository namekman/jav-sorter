import { describe, expect, it } from 'vitest'
import { metadataSourceLabel } from './MetadataChooserDialog'
import type { ScanResult } from '@/lib/scanner'

type Entry = ScanResult['metadatas'][number]

// Records scanned before source tracking existed have no provider name.
const legacy = (metadata: Entry['metadata']) =>
  ({ metadata }) as unknown as Entry

describe('metadataSourceLabel', () => {
  it('uses the recorded provider name', () => {
    expect(
      metadataSourceLabel({
        sourceProvider: 'dmm-ja',
        metadata: { id: 'ABC-001', url: 'https://video.dmm.co.jp/x' },
      }),
    ).toBe('dmm-ja')
  })

  it('falls back to the metadata host for legacy records', () => {
    expect(
      metadataSourceLabel(
        legacy({ id: 'ABC-001', url: 'https://www.mgstage.com/product/x/' }),
      ),
    ).toBe('www.mgstage.com')
  })

  it('falls back to unknown without any url', () => {
    expect(metadataSourceLabel(legacy({ id: 'ABC-001' }))).toBe(
      'unknown source',
    )
  })
})
