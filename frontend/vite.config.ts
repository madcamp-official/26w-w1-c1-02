import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  server: { proxy: { '/api': 'http://127.0.0.1:3000' } },
  plugins: [
    react(),
    {
      name: 'mock-worker',
      configureServer(server) {
        // Keep MSW's worker out of public/ and production bundles.
        server.middlewares.use('/mockServiceWorker.js', (_req, res) => {
          res.setHeader('Content-Type', 'application/javascript')
          res.end(readFileSync(new URL(import.meta.resolve('msw/mockServiceWorker.js'))))
        })
      },
    },
  ],
})
