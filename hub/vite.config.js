import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const target = process.env.HUB_URL || 'http://localhost:8080'
const proxied = ['/api', '/files', '/cyberchef', '/hook']

export default defineConfig({
  root: 'web',
  plugins: [react()],
  build: { outDir: '../dist', emptyOutDir: true, chunkSizeWarningLimit: 2000 },
  server: {
    proxy: {
      ...Object.fromEntries(proxied.map((p) => [p, { target }])),
      '/socket.io': { target, ws: true },
      '/yjs': { target, ws: true },
      '/term': { target, ws: true },
    },
  },
})
