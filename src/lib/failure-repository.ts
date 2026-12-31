import { createServerOnlyFn } from '@tanstack/react-start'
import { FailureTable, type FailureRecord, type Task } from './db'

const MAX_FAILURES = 50

export const listFailures = createServerOnlyFn(async () => {
  await FailureTable.sync()
  const rows = await FailureTable.findAll({
    order: [['at', 'DESC']],
    limit: MAX_FAILURES,
  })
  return rows.map((row) => {
    const record = row.get()
    return {
      task: {
        type: record.type,
        path: record.path,
        customId: record.customId ?? undefined,
      } as Task,
      message: record.message,
      at: Number(record.at),
    }
  })
})

export const recordFailure = createServerOnlyFn(
  async (record: FailureRecord) => {
    await FailureTable.sync()
    await FailureTable.upsert(record)
    // Keep only the most recent failures.
    const rows = await FailureTable.findAll({
      order: [['at', 'DESC']],
      attributes: ['path', 'type', 'at'],
    })
    const stale = rows.slice(MAX_FAILURES)
    for (const row of stale) {
      const old = row.get()
      await FailureTable.destroy({
        where: { path: old.path, type: old.type, at: old.at },
      })
    }
  },
)

export const removeFailure = createServerOnlyFn(
  async (match: { path: string; type: string; at: number }) => {
    await FailureTable.sync()
    await FailureTable.destroy({
      where: { path: match.path, type: match.type, at: match.at },
    })
  },
)

export const clearFailures = createServerOnlyFn(async () => {
  await FailureTable.sync()
  await FailureTable.destroy({ where: {} })
})
