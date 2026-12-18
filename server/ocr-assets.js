import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const dependency = (path) => fileURLToPath(new URL('../node_modules/' + path, import.meta.url))
const assets = {
  'worker.min.js': dependency('tesseract.js/dist/worker.min.js'),
  'tesseract-core-lstm.wasm.js': dependency('tesseract.js-core/tesseract-core-lstm.wasm.js'),
  'tesseract-core-simd-lstm.wasm.js': dependency('tesseract.js-core/tesseract-core-simd-lstm.wasm.js'),
  'tesseract-core-relaxedsimd-lstm.wasm.js': dependency('tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js'),
  'spa.traineddata.gz': dependency('@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz'),
  'LICENSE-tesseract.txt': dependency('tesseract.js-core/LICENSE'),
  'LICENSE-worker.txt': dependency('tesseract.js/dist/worker.min.js.LICENSE.txt'),
}

export function ocrAssetsPlugin() {
  return {
    name: 'finly-local-ocr-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = new URL(req.url || '/', 'http://localhost').pathname
        const name = path.includes('/ocr/') ? path.split('/ocr/').at(-1) : ''
        if (!name || !Object.hasOwn(assets, name)) return next()
        res.setHeader('Content-Type', name.endsWith('.js') ? 'application/javascript' :
          name.endsWith('.gz') ? 'application/gzip' : 'text/plain')
        res.end(readFileSync(assets[name]))
      })
    },
    generateBundle() {
      for (const [name, path] of Object.entries(assets)) {
        this.emitFile({ type: 'asset', fileName: 'ocr/' + name, source: readFileSync(path) })
      }
    },
  }
}
