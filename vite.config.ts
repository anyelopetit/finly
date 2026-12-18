import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { bcvRateDevPlugin } from './server/bcv-rate-dev.js'
import { ocrAssetsPlugin } from './server/ocr-assets.js'

export default defineConfig({
  plugins: [react(), bcvRateDevPlugin(), ocrAssetsPlugin(), {
    name: 'finly-offline-shell',
    apply: 'build',
    closeBundle() {
      const assets = readdirSync('dist/assets', { recursive: true })
        .map(String)
        .filter((name) => !name.endsWith('.map') && !name.startsWith('presentationPreview'))
        .map((name) => `assets/${name}`)
      const paths = ['index.html', 'manifest.webmanifest', 'finly-logo.svg', ...assets]
      const ocr = readdirSync('dist/ocr').filter((name) => name.endsWith('.js') || name.endsWith('.gz')).map((name) => 'ocr/' + name)
      const hash = createHash('sha256')
      for (const path of [...paths, ...ocr]) hash.update(readFileSync(join('dist', path)))
      const worker = readFileSync('dist/sw.js', 'utf8')
        .replace('/* PRECACHE */ []', JSON.stringify(paths))
        .replace('/* OCR_ASSETS */ []', JSON.stringify(ocr))
        .replace('PRECACHE_VERSION', hash.digest('hex').slice(0, 16))
      writeFileSync('dist/sw.js', worker)
    },
  }],
  define: {
    'import.meta.env.VITE_BUILD_ID': JSON.stringify(process.env.GITHUB_SHA?.slice(0, 8) || process.env.VITE_BUILD_ID || 'local'),
  },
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
