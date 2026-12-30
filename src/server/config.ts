import { createServerFn } from '@tanstack/react-start'
import type { Config } from '@/model/Config'
import {
  getConfig,
  getThumbsCsv,
  saveConfig,
  saveThumbsCsv,
} from '@/lib/config'

export const getConfigFn = createServerFn({ method: 'GET' }).handler(() =>
  getConfig(),
)

export const updateConfigFn = createServerFn({ method: 'POST' })
  .inputValidator((config: Config) => config)
  .handler(({ data }) => saveConfig(data))

export const getThumbsCsvFn = createServerFn({ method: 'GET' }).handler(() =>
  getThumbsCsv(),
)

export const saveThumbsCsvFn = createServerFn({ method: 'POST' })
  .inputValidator((content: string) => content)
  .handler(({ data }) => saveThumbsCsv(data))
