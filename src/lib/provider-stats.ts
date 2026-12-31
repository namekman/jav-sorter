import { createServerOnlyFn } from '@tanstack/react-start'
import { ProviderStatTable } from './db'

/** Records one provider lookup outcome; never throws into the scan. */
export const recordProviderResult = createServerOnlyFn(
  async (result: {
    name: string
    ok: boolean
    ms: number
    results: number
    error?: string
  }) => {
    try {
      await ProviderStatTable.sync()
      const existing = await ProviderStatTable.findByPk(result.name)
      const prev = existing?.get()
      await ProviderStatTable.upsert({
        name: result.name,
        successes: (prev?.successes ?? 0) + (result.ok ? 1 : 0),
        failures: (prev?.failures ?? 0) + (result.ok ? 0 : 1),
        totalMs: Number(prev?.totalMs ?? 0) + result.ms,
        totalResults: (prev?.totalResults ?? 0) + result.results,
        lastAt: Date.now(),
        lastError: result.ok ? prev?.lastError : result.error,
      })
    } catch {
      // Statistics must never break a scan.
    }
  },
)

export const listProviderStats = createServerOnlyFn(async () => {
  await ProviderStatTable.sync()
  const rows = await ProviderStatTable.findAll({ order: [['name', 'ASC']] })
  return rows.map((row) => {
    const stat = row.get()
    const calls = stat.successes + stat.failures
    return {
      ...stat,
      totalMs: Number(stat.totalMs),
      avgMs: calls ? Math.round(Number(stat.totalMs) / calls) : 0,
      successRate: calls ? Math.round((stat.successes / calls) * 100) : 0,
    }
  })
})
