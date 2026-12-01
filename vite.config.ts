import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { bcvRateDevPlugin } from './server/bcv-rate-dev.js'

export default defineConfig({
  plugins: [react(), bcvRateDevPlugin()],
  base: process.env.VITE_BASE_PATH || '/',
  build: { rollupOptions: { input: { app: 'index.html', presentationPreview: 'presentation-app.html' } } },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    host: true,
    allowedHosts: true, // Allow Cloudflare Tunnel hostnames
  },
})
