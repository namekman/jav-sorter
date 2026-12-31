export type Config = {
  sourceDir: string
  targetDir: string
  fc2TargetDir: string
  /**
   * Per-metadata-field ordered provider names. When a file is scanned,
   * each listed field takes its value from the first named provider
   * that produced one, instead of the default merge order.
   */
  fieldPriorities?: Partial<Record<string, string[]>>
  /** Provider names to skip entirely when scanning. */
  disabledProviders?: string[]
}
