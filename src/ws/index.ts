import fs from 'node:fs'
import nodePath from 'node:path'
import { Server } from 'socket.io'
import {
  getAllScans,
  getScan,
  removeScan,
  updateScan,
} from '../lib/scan-repository'
import { listVideoFiles, scanFile } from '../lib/scanner'
import { moveFile } from '../lib/move-file'
import {
  getSortRecord,
  listSorts,
  recordSort,
  removeSortRecord,
} from '../lib/sort-repository'
import {
  clearFailures as clearFailureRecords,
  listFailures,
  recordFailure as recordFailureRecord,
  removeFailure as removeFailureRecord,
} from '../lib/failure-repository'
import { queueLog } from '../lib/queue-log'
import { fetchActresses } from '../lib/actress-store'
import { sortFile } from '../lib/sort'
import { getConfig } from '../lib/config'
import {
  destroyTask,
  getAllTasks,
  getFirstTask,
  saveTask,
} from '../lib/task-repository'
import type { Socket } from 'socket.io'
import type { Task } from '../lib/db'
import type { ViteDevServer } from 'vite'

/**
 * Sends an event to a socket in a fail-safe manner.
 */
const sendEvent = <TSock extends Socket>(
  socket: TSock,
  ...args: Parameters<TSock['emit']>
) => {
  try {
    socket.emit.call(socket, ...args)
  } catch {}
}

/**
 * Broadcast an event to all opened socket in a fail-safe manner.
 */
const broadcastEvent = <TSock extends Server>(
  server: TSock,
  ...args: Parameters<TSock['sockets']['emit']>
) => {
  try {
    server.sockets.emit.call(server.sockets, ...args)
  } catch {}
}

const broadcastSortHistory = (io: Server) => {
  listSorts()
    .then((history) => broadcastEvent(io, 'sort-history', history))
    .catch(() => {})
}

export type TaskFailure = { task: Task; message: string; at: number }

const broadcastError = (
  io: Server,
  task: Task,
  error: unknown,
  record?: (failure: TaskFailure) => void,
) => {
  const failure: TaskFailure = {
    task: { type: task.type, path: task.path, customId: task.customId },
    message: error instanceof Error ? error.message : String(error),
    at: Date.now(),
  }
  record?.(failure)
  broadcastEvent(io, 'error', failure)
}

const executor = (
  io: Server,
  type: Task['type'],
  recordFailure: (failure: TaskFailure) => void,
) => {
  let currentTask: Task | undefined

  const worker = async (task: Task) => {
    switch (task.type) {
      case 'sort': {
        const scan = await getScan(task.path).catch((error) =>
          broadcastError(io, task, error, recordFailure),
        )
        if (scan) {
          const config = getConfig()
          const outDir =
            scan.currentMetadata.type === 'fc2'
              ? config.fc2TargetDir
              : config.targetDir
          const dest = await sortFile({ media: scan, outDir }).catch(
            (error) => {
              broadcastError(io, task, error, recordFailure)
              return undefined
            },
          )
          if (dest) {
            await recordSort({ path: task.path, dest, at: Date.now() }).catch(
              () => {},
            )
            broadcastSortHistory(io)
          }
          return dest
        }
        return
      }
      case 'scan': {
        // A directory scans as a batch: expand it into one scan task
        // per video file it contains, recursively.
        const isDirectory = (() => {
          try {
            return fs.statSync(task.path).isDirectory()
          } catch {
            return false
          }
        })()
        if (isDirectory) {
          const files = listVideoFiles(task.path)
          queueLog(
            `[scan] expanding folder ${task.path} into ${files.length} scan tasks`,
          )
          for (const file of files) {
            await saveTask({ type: 'scan', path: file })
          }
          getAllTasks().then((tasks) => broadcastEvent(io, 'queue', tasks))
          return
        }
        return await scanFile(
          task.path,
          await fetchActresses(),
          task.customId,
        ).catch((error) => broadcastError(io, task, error, recordFailure))
      }
    }
  }

  const stallMs = Number(process.env.QUEUE_STALL_MS ?? 5 * 60 * 1000)
  let taskStartedAt = 0
  let lastStallLogAt = 0

  // Stall watchdog: a task that never finishes (hung provider, dead
  // browser connection, ...) would otherwise block the queue forever
  // without a trace. Log it, repeatedly while it lasts, so the stuck
  // file can be found in queue-debug.log.
  const watchdog = setInterval(() => {
    if (!currentTask || !taskStartedAt) {
      return
    }
    const elapsed = Date.now() - taskStartedAt
    if (elapsed > stallMs && Date.now() - lastStallLogAt > 60 * 1000) {
      lastStallLogAt = Date.now()
      queueLog(
        `[${type}] STALL: ${currentTask.path} has been running for ${Math.round(elapsed / 1000)}s (threshold ${Math.round(stallMs / 1000)}s); the queue is blocked behind it`,
      )
    }
  }, 10 * 1000)
  watchdog.unref()

  const execute = async (task: Task) => {
    currentTask = task
    taskStartedAt = Date.now()
    lastStallLogAt = 0
    queueLog(
      `[${type}] begin ${task.path}${task.customId ? ` (custom id ${task.customId})` : ''}`,
    )
    try {
      const result = await worker(task)
      switch (task.type) {
        case 'scan':
          if (result) {
            broadcastEvent(io, 'new-scan', result)
          }
          break
        case 'sort':
          // Only a successful sort (a destination) removes the scan;
          // failures surface through the error event instead.
          if (result) {
            broadcastEvent(io, 'scan-removed', task.path)
          }
          break
      }
      queueLog(`[${type}] done ${task.path} in ${Date.now() - taskStartedAt}ms`)
    } catch (error) {
      // The worker catches most errors itself; anything escaping to
      // here must still not kill the executor loop.
      queueLog(
        `[${type}] FAILED ${task.path}: ${error instanceof Error ? error.message : String(error)}`,
      )
      broadcastError(io, task, error, recordFailure)
    } finally {
      await destroyTask(task.path).catch((error) =>
        queueLog(
          `[${type}] could not remove finished task ${task.path}: ${error instanceof Error ? error.message : String(error)}`,
        ),
      )
      getAllTasks()
        .then((tasks) => broadcastEvent(io, 'queue', tasks))
        .catch(() => {})
      currentTask = undefined
      taskStartedAt = 0
    }
  }

  let running = false
  const start = async () => {
    if (running) {
      return
    }
    running = true
    try {
      for (;;) {
        const task = await getFirstTask(type)
        if (!task) {
          break
        }
        await execute(task.get())
      }
    } catch (error) {
      // A dead loop with thousands of tasks still queued looks exactly
      // like "the queue stopped until restart". Log it and retry on a
      // timer so transient database problems heal themselves.
      queueLog(
        `[${type}] executor loop error: ${error instanceof Error ? error.message : String(error)}; retrying in 5s`,
      )
      const timer = setTimeout(() => {
        void start()
      }, 5000)
      timer.unref()
    } finally {
      running = false
    }
  }

  return { start }
}

export const configureSocketIO = (io: Server) => {
  // Failures persist in SQLite so the queue view still shows them
  // after a server restart; clients receive the whole list on change.
  const broadcastFailures = () => {
    listFailures()
      .then((failures) => broadcastEvent(io, 'failures', failures))
      .catch(() => {})
  }
  const recordFailure = (failure: TaskFailure) => {
    recordFailureRecord({
      path: failure.task.path,
      type: failure.task.type,
      customId: failure.task.customId,
      message: failure.message,
      at: failure.at,
    })
      .then(broadcastFailures)
      .catch(() => {})
  }
  const removeFailure = (match: { path: string; type: string; at: number }) => {
    removeFailureRecord(match)
      .then(broadcastFailures)
      .catch(() => {})
  }

  const scanExecutor = executor(io, 'scan', recordFailure)
  const sortExecutor = executor(io, 'sort', recordFailure)

  scanExecutor.start()
  sortExecutor.start()
  getAllTasks()
    .then((tasks) =>
      queueLog(`queue ready: ${tasks.length} task(s) pending at startup`),
    )
    .catch(() => {})

  const addTask = (task: Task) => {
    saveTask(task).then(() => {
      switch (task.type) {
        case 'scan':
          scanExecutor.start()
          break
        case 'sort':
          sortExecutor.start()
          break
      }
    })
    getAllTasks().then((tasks) => broadcastEvent(io, 'queue', tasks))
  }
  io.on('connection', (socket) => {
    // The client socket connects before React registers its listeners,
    // so the initial state is (re)sent whenever the client asks for it.
    const sendState = () => {
      getAllScans()
        .then((scans) => {
          sendEvent(socket, 'scans', scans)
        })
        .catch()
      getAllTasks().then((tasks) => {
        sendEvent(socket, 'queue', tasks)
      })
      listSorts()
        .then((history) => sendEvent(socket, 'sort-history', history))
        .catch(() => {})
      listFailures()
        .then((failures) => sendEvent(socket, 'failures', failures))
        .catch(() => {})
    }
    sendState()
    socket.on('sync', sendState)
    socket.on('scan', (payload: string | { path: string; id?: string }) => {
      const task: Task =
        typeof payload === 'string'
          ? { type: 'scan', path: payload }
          : {
              type: 'scan',
              path: payload.path,
              customId: payload.id?.trim() || undefined,
            }
      addTask(task)
    })
    socket.on('sort', (path: string) => {
      addTask({ type: 'sort', path })
    })
    socket.on('removed', (path: string) => {
      removeScan(path)
      broadcastEvent(io, 'scan-removed', path)
    })
    socket.on(
      'dismiss-failure',
      (match: { path: string; type: string; at: number }) => {
        removeFailure(match)
      },
    )
    socket.on('clear-failures', () => {
      clearFailureRecords()
        .then(broadcastFailures)
        .catch(() => {})
    })
    socket.on('retry-failure', (failure: TaskFailure) => {
      removeFailure({
        path: failure.task.path,
        type: failure.task.type,
        at: failure.at,
      })
      addTask({
        type: failure.task.type,
        path: failure.task.path,
        customId: failure.task.customId,
      })
    })
    socket.on('update', (params: Parameters<typeof updateScan>[0]) => {
      updateScan(params)
    })
    socket.on('undo-sort', async (originalPath: string) => {
      const task: Task = { type: 'sort', path: originalPath }
      try {
        const record = await getSortRecord(originalPath)
        if (!record) {
          throw new Error('No sort record found for this file')
        }
        fs.mkdirSync(nodePath.dirname(originalPath), { recursive: true })
        await moveFile(record.dest, originalPath)
        await removeSortRecord(originalPath)
        broadcastSortHistory(io)
        const result = await scanFile(
          originalPath,
          await fetchActresses(),
        ).catch((error) => {
          broadcastError(
            io,
            { type: 'scan', path: originalPath },
            error,
            recordFailure,
          )
          return undefined
        })
        if (result) {
          broadcastEvent(io, 'new-scan', result)
        }
      } catch (error) {
        broadcastError(io, task, error, recordFailure)
      }
    })
  })
}

export const configureWsServer = (server: ViteDevServer) => {
  configureSocketIO(new Server(server.httpServer!))
}
