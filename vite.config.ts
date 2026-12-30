import { defineConfig } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import viteTsConfigPaths from 'vite-tsconfig-paths'
import tailwindcss from '@tailwindcss/vite'
import { nitro } from 'nitro/vite'
import { configureWsServer } from './src/ws'

const config = defineConfig(({ command }) => ({
  plugins: [
    // this is the plugin that enables path aliases
    viteTsConfigPaths({
      projects: ['./tsconfig.json'],
    }),
    tailwindcss(),
    {
      name: 'socket.io',
      configureServer: configureWsServer,
    },
    tanstackStart(),
    nitro(),
    viteReact(),
  ],
  // In production there is no Vite server for the plugin above to attach
  // socket.io to, so the built server starts it on its own port instead
  // (see src/server/socket-plugin.ts). Build-only, so dev never runs two
  // socket servers at once.
  nitro:
    command === 'build' ? { plugins: ['./src/server/socket-plugin.ts'] } : {},
  build: {
    rollupOptions: {
      external: ['sqlite3', 'mariadb'],
    },
  },
}))

export default config
