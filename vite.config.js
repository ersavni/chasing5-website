import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { trackerMiddleware } from './server/sheets.mjs'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'GOOGLE_')
  return {
    plugins: [react(), {
      name: 'chasing5-tracker',
      configureServer(server) {
        server.middlewares.use(trackerMiddleware(env))
      },
      configurePreviewServer(server) {
        server.middlewares.use(trackerMiddleware(env))
      },
    }],
  }
})
