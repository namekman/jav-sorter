import { createServer } from 'node:http'
import { Server } from 'socket.io'
import { configureSocketIO } from '../ws'

// Production counterpart of the Vite dev plugin in vite.config.ts. The
// built Nitro server has no Vite server to attach socket.io to, so in
// production the socket server runs on its own port (SOCKET_PORT,
// default 3001) inside the same process, and the client connects to it
// explicitly (see ScanContext). Registered only for builds; in dev the
// Vite plugin already serves socket.io on the app origin, and running
// both would start two competing task executors.
const startedKey = Symbol.for('jav-sorter.socket-plugin')

export default function socketPlugin() {
  const globalState = globalThis as Record<symbol, unknown>
  if (globalState[startedKey]) {
    return
  }
  globalState[startedKey] = true
  const port = Number(process.env.SOCKET_PORT ?? 3001)
  const httpServer = createServer()
  const io = new Server(httpServer, {
    cors: { origin: true, credentials: true },
  })
  configureSocketIO(io)
  httpServer.listen(port, () => {
    console.log(`[socket.io] listening on port ${port}`)
  })
}
