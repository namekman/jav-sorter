import { createServerOnlyFn } from '@tanstack/react-start'
import {  SortTable } from './db'
import type {SortRecord} from './db';

export const recordSort = createServerOnlyFn((record: SortRecord) =>
  SortTable.upsert(record),
)

export const listSorts = createServerOnlyFn(async () => {
  await SortTable.sync()
  const rows = await SortTable.findAll({
    order: [['at', 'DESC']],
    limit: 200,
  })
  return rows.map((row) => row.get())
})

export const getSortRecord = createServerOnlyFn((path: string) =>
  SortTable.findByPk(path).then((row) => row?.get()),
)

export const removeSortRecord = createServerOnlyFn((path: string) =>
  SortTable.destroy({ where: { path } }),
)
