import { findIndex, sortBy } from 'lodash-es'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import io from 'socket.io-client'
import { toast } from 'sonner'
import type { PropsWithChildren } from 'react'
import type { Task } from '@/ws'
import type { Metadata } from '@/model/Metadata'
import type { ScanResult } from '@/lib/scanner'

type Status = { inProgress: boolean; type: 'sort' | 'scan'; key: string }

export type TaskFailure = {
  task: Task
  message: string
  at: number
}

type ScanContextState = {
  scan: (path: string, id?: string) => void
  update: (data: {
    path: string
    currentMetadata: Metadata
    reload?: boolean
  }) => void
  sort: (path: string) => void
  remove: (path: string) => void
  scans: ScanResult[]
  queue: { type: 'sort' | 'scan'; path: string }[]
  failures: TaskFailure[]
  retryFailure: (failure: TaskFailure) => void
  dismissFailure: (failure: TaskFailure) => void
  clearFailures: () => void
  sorted: { path: string; dest: string; at: number }[]
  undoSort: (path: string) => void
}

// In dev, the Vite plugin serves socket.io on the app origin. The
// production server has no Vite, so it runs socket.io on its own port
// (see src/server/socket-plugin.ts) and the client connects explicitly.
const socketUrl =
  import.meta.env.DEV || typeof window === 'undefined'
    ? undefined
    : `${window.location.protocol}//${window.location.hostname}:${import.meta.env.VITE_SOCKET_PORT ?? '3001'}`

const socket = io(socketUrl)

const ScanContext = createContext<ScanContextState>({
  scan: () => {},
  update: () => {},
  sort: () => {},
  remove: () => {},
  scans: [],
  queue: [],
  failures: [],
  retryFailure: () => {},
  dismissFailure: () => {},
  clearFailures: () => {},
  sorted: [],
  undoSort: () => {},
})

export const useScanContext = () => useContext(ScanContext)

export const ScanContextProvider = ({ children }: PropsWithChildren) => {
  const [data, setData] = useState<ScanResult[]>([])
  const [tmpQueue, setTmpQueue] = useState<
    { type: 'sort' | 'scan'; path: string }[]
  >([])
  const [queue, setQueue] = useState<{ type: 'sort' | 'scan'; path: string }[]>(
    [],
  )
  const [failures, setFailures] = useState<TaskFailure[]>([])
  const [sorted, setSorted] = useState<
    { path: string; dest: string; at: number }[]
  >([])
  useEffect(() => {
    socket.on('scans', (scans) => {
      setData(scans)
    })
    socket.on('new-scan', (scan) => {
      setData((data) =>
        sortBy([...data.filter((d) => d.path !== scan.path), scan], (s) =>
          s.path.toLowerCase(),
        ),
      )
    })
    socket.on('scan-removed', (scanPath) => {
      setData((data) => data.filter(({ path }) => path !== scanPath))
    })
    socket.on('queue', (queue: { type: 'sort' | 'scan'; path: string }[]) => {
      setQueue(queue)
    })
    socket.on('error', (failure: TaskFailure) => {
      toast.error(
        `${failure.task.type} failed: ${failure.task.path} (${failure.message})`,
      )
    })
    // The server keeps the failure list so it survives page reloads.
    socket.on('failures', (list: TaskFailure[]) => {
      setFailures(list)
    })
    socket.on(
      'sort-history',
      (history: { path: string; dest: string; at: number }[]) => {
        setSorted(history)
      },
    )
    // The socket may have connected (and been sent the initial state)
    // before these listeners were registered; ask for a fresh copy on
    // mount and on every reconnect.
    socket.on('connect', () => socket.emit('sync'))
    if (socket.connected) {
      socket.emit('sync')
    }
  }, [])

  const sendEvent = useCallback(
    (ev: { type: 'sort' | 'scan'; path: string }) => {
      socket.emit(ev.type, ev.path)
      setTmpQueue((q) => [...q, ev])
    },
    [setTmpQueue],
  )

  useEffect(() => {
    setTmpQueue([])
  }, [queue])

  const value: ScanContextState = useMemo(
    () => ({
      scans: data,
      queue: [...queue, ...tmpQueue],
      scan: (path, id) =>
        id
          ? socket.emit('scan', { path, id })
          : sendEvent({ type: 'scan', path }),
      sort: (path) => sendEvent({ type: 'sort', path }),
      update: (params) => {
        const idx = findIndex(data, (d) => d.path === params.path)
        if (idx !== -1) {
          data[idx].currentMetadata = params.currentMetadata
          socket.emit('update', data[idx])
          setData((d) => [
            ...d.slice(0, idx),
            params.reload
              ? {
                  ...data[idx],
                }
              : data[idx],
            ...d.slice(idx + 1),
          ])
        }
      },
      remove: (path) => socket.emit('removed', path),
      failures,
      retryFailure: (failure) => {
        setFailures((current) => current.filter((f) => f !== failure))
        socket.emit('retry-failure', failure)
      },
      dismissFailure: (failure) => {
        setFailures((current) => current.filter((f) => f !== failure))
        socket.emit('dismiss-failure', {
          path: failure.task.path,
          type: failure.task.type,
          at: failure.at,
        })
      },
      clearFailures: () => {
        setFailures([])
        socket.emit('clear-failures')
      },
      sorted,
      undoSort: (path) => socket.emit('undo-sort', path),
    }),
    [queue, data, sendEvent, failures, sorted],
  )

  return <ScanContext.Provider value={value}>{children}</ScanContext.Provider>
}
