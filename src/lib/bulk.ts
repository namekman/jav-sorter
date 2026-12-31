import { merge } from 'lodash-es'
import type { ScanResult } from './scanner'
import type { Metadata } from '@/model/Metadata'

export const providerNames = [
  'av-wiki',
  'shirouto-wiki',
  'shiroutoname',
  'dmm-ja',
  'mgs-ja',
  '3xPlanet',
  'fd2',
  'paipancon',
  'fc2',
]

/**
 * The merged metadata a scan would get from one provider's candidate:
 * the candidate's values win over the current ones, like picking that
 * candidate in the metadata chooser. Undefined when the provider did
 * not produce a candidate for this scan.
 */
export const applyProviderCandidate = (
  scan: ScanResult,
  providerName: string,
): Metadata | undefined => {
  const candidate = scan.metadatas.find(
    (entry) => entry.sourceProvider === providerName,
  )
  if (!candidate) {
    return undefined
  }
  return merge({}, scan.currentMetadata, candidate.metadata) as Metadata
}

/** Applies one provider's candidate to every scan that has one. */
export const bulkApplyProvider = (
  scans: ScanResult[],
  paths: Set<string>,
  providerName: string,
) =>
  scans.flatMap((scan) => {
    if (!paths.has(scan.path)) {
      return []
    }
    const metadata = applyProviderCandidate(scan, providerName)
    return metadata ? [{ path: scan.path, currentMetadata: metadata }] : []
  })
