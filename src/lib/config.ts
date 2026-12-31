import fs from 'node:fs'
import * as csv from 'csv'
import type { Config } from '@/model/Config'

const configPath = './config/config.json'
export const thumbsPath = './config/jvThumbs.csv'

export const getConfig = () =>
  JSON.parse(fs.readFileSync(configPath, 'utf8')) as Config

export const saveConfig = (config: Config) => {
  for (const key of ['sourceDir', 'targetDir', 'fc2TargetDir'] as const) {
    const dir = config[key]
    if (!dir || !fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
      throw new Error(
        `${key} is not an existing directory: ${dir || '(empty)'}`,
      )
    }
  }
  fs.writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`)
  return config
}

export const getThumbsCsv = () =>
  fs.existsSync(thumbsPath) ? fs.readFileSync(thumbsPath, 'utf8') : ''

export const saveThumbsCsv = async (content: string) => {
  // Refuse to overwrite the actress database with something the CSV
  // parser (or the column layout fetchActresses relies on) cannot use.
  const rows = await new Promise<string[][]>((resolve, reject) => {
    csv.parse(content, (error, records) =>
      error ? reject(error) : resolve(records),
    )
  }).catch((error: Error) => {
    throw new Error(`Invalid CSV: ${error.message}`)
  })
  const badLine = rows.findIndex((row) => row.length > 1 && row.length < 5)
  if (badLine !== -1) {
    throw new Error(
      `Invalid CSV: line ${badLine + 1} has ${rows[badLine].length} columns, expected at least 5`,
    )
  }
  fs.writeFileSync(thumbsPath, content)
  return { rows: rows.length }
}
