import { DataTypes, Sequelize } from 'sequelize'
import type { Model } from 'sequelize'
import type { ScanResult } from './scanner'

export type Task = {
  type: 'sort' | 'scan'
  path: string
  /** Product code to search for instead of the filename-derived one. */
  customId?: string
}

export const sequelize = new Sequelize(
  process.env.DATABASE_URL ?? 'sqlite:config/db/scanner.db',
  { logging: false },
)
export const ScanTable = sequelize.define<Model<ScanResult, ScanResult>>(
  'scans',
  {
    path: { type: DataTypes.CHAR, primaryKey: true },
    metadatas: DataTypes.JSON,
    currentMetadata: DataTypes.JSON,
  },
)
export const TaskTable = sequelize.define<Model<Task, Task>>('tasks', {
  path: { type: DataTypes.CHAR, primaryKey: true },
  type: DataTypes.CHAR,
  customId: DataTypes.CHAR,
})

export type FailureRecord = {
  path: string
  type: 'sort' | 'scan'
  customId?: string
  message: string
  at: number
}

export const FailureTable = sequelize.define<
  Model<FailureRecord, FailureRecord>
>('failures', {
  path: { type: DataTypes.CHAR, primaryKey: true },
  type: { type: DataTypes.CHAR, primaryKey: true },
  at: { type: DataTypes.BIGINT, primaryKey: true },
  customId: DataTypes.CHAR,
  message: DataTypes.TEXT,
})

export type ProviderStatRecord = {
  name: string
  successes: number
  failures: number
  totalMs: number
  totalResults: number
  lastAt: number
  lastError?: string
}

export const ProviderStatTable = sequelize.define<
  Model<ProviderStatRecord, ProviderStatRecord>
>('provider_stats', {
  name: { type: DataTypes.CHAR, primaryKey: true },
  successes: DataTypes.INTEGER,
  failures: DataTypes.INTEGER,
  totalMs: DataTypes.BIGINT,
  totalResults: DataTypes.INTEGER,
  lastAt: DataTypes.BIGINT,
  lastError: DataTypes.TEXT,
})

export type WatchedRecord = { folder: string; at: number }

export const WatchedTable = sequelize.define<
  Model<WatchedRecord, WatchedRecord>
>('watched', {
  folder: { type: DataTypes.CHAR, primaryKey: true },
  at: DataTypes.BIGINT,
})

export type SortRecord = { path: string; dest: string; at: number }

export const SortTable = sequelize.define<Model<SortRecord, SortRecord>>(
  'sorts',
  {
    path: { type: DataTypes.CHAR, primaryKey: true },
    dest: DataTypes.CHAR,
    at: DataTypes.BIGINT,
  },
)
