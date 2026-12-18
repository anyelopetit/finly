import type { Worker } from 'tesseract.js'
import { parsePaymentReceipt, type PaymentReceiptDraft } from './paymentReceipt'

const MAX_FILE_BYTES = 8 * 1024 * 1024
const MAX_PIXELS = 16_000_000

async function imageSize(file: File): Promise<{ width: number; height: number }> {
  if (typeof createImageBitmap === 'function') {
    const image = await createImageBitmap(file)
    const size = { width: image.width, height: image.height }
    image.close()
    return size
  }
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    return { width: image.naturalWidth, height: image.naturalHeight }
  } finally { URL.revokeObjectURL(url) }
}

export async function scanPaymentReceipt(file: File, signal: AbortSignal): Promise<PaymentReceiptDraft> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > MAX_FILE_BYTES || !file.size) {
    throw new Error('Elige una imagen PNG, JPG o WebP de hasta 8 MB.')
  }
  const size = await imageSize(file)
  if (!size.width || !size.height || size.width * size.height > MAX_PIXELS) {
    throw new Error('La imagen es demasiado grande. Usa una captura de hasta 16 megapíxeles.')
  }
  if (signal.aborted) throw new Error('Lectura cancelada.')
  const { createWorker } = await import('tesseract.js')
  if (signal.aborted) throw new Error('Lectura cancelada.')
  const base = new URL('ocr/', new URL(import.meta.env.BASE_URL, window.location.origin)).href
  let worker: Worker | undefined
  let stopped = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let abort: () => void = () => {}
  try {
    const cancellation = new Promise<never>((_, reject) => {
      abort = () => { stopped = true; reject(new Error('Lectura cancelada o agotada.')) }
      signal.addEventListener('abort', abort, { once: true })
      timer = setTimeout(abort, 20_000)
    })
    const work = (async () => {
      const created = await createWorker('spa', 1, {
        workerPath: base + 'worker.min.js', corePath: base, langPath: base,
        workerBlobURL: false, cacheMethod: 'write', errorHandler: () => {},
      })
      if (stopped) { await created.terminate(); throw new Error('Lectura cancelada.') }
      worker = created
      const result = await created.recognize(file)
      return parsePaymentReceipt(result.data.text)
    })()
    return await Promise.race([work, cancellation])
  } finally {
    stopped = true
    if (timer) clearTimeout(timer)
    signal.removeEventListener('abort', abort)
    if (worker) await worker.terminate().catch(() => {})
  }
}
