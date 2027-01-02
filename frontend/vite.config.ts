import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { roomMocks } from './src/mocks/server'

export default defineConfig(({ mode }) => ({
  server: { proxy: { '/api': 'http://127.0.0.1:3000' } },
  plugins: [react(), mode === 'development' && roomMocks()],
}))
