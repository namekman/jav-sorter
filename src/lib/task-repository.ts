import fs from 'node:fs'
import { createServerOnlyFn } from '@tanstack/react-start'
import { QueryTypes } from 'sequelize'
import { TaskTable, sequelize } from './db'
import type { WhereOptions } from 'sequelize'
import type { Task } from './db'

// Sequelize's sync({ alter: true }) does not add columns on SQLite, so
// the customId column is migrated in by hand, once per process.
let tasksTableReady: Promise<void> | undefined
const ensureTasksTable = () => {
  tasksTableReady ??= (async () => {
    await TaskTable.sync()
    const columns = await sequelize.query<{ name: string }>(
      'PRAGMA table_info(tasks)',
      { type: QueryTypes.SELECT },
    )
    if (!columns.some((column) => column.name === 'customId')) {
      await sequelize.query('ALTER TABLE tasks ADD COLUMN customId CHAR(255)')
    }
  })()
  return tasksTableReady
}

export const getAllTasks = createServerOnlyFn(
  async (where?: WhereOptions<Task>) => {
    await ensureTasksTable()
    const tasks = await TaskTable.findAll({ where })
    tasks
      .filter((task) => !fs.existsSync(task.get().path))
      .forEach((task) => destroyTask(task.get().path))
    return tasks
      .filter((task) => fs.existsSync(task.get().path))
      .map((task) => task.get())
  },
)
export const getTasksByType = createServerOnlyFn(async (type: Task['type']) =>
  getAllTasks({ type }),
)

export const getTask = createServerOnlyFn(async (path: string) => {
  await ensureTasksTable()
  return await TaskTable.findByPk(path)
})

export const destroyTask = createServerOnlyFn((path: string) =>
  TaskTable.destroy({
    where: {
      path,
    },
  }),
)

export const getFirstTask = createServerOnlyFn(async (type: Task['type']) => {
  await ensureTasksTable()
  return await TaskTable.findOne({ where: { type } })
})

export const saveTask = createServerOnlyFn(async (task: Task) => {
  const t = await getTask(task.path)
  if (!t) {
    await TaskTable.create(task)
  }
})
