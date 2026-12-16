import { describe, expect, it, vi } from 'vitest'
import { parsePaymentReceipt, parseReceiptAmount } from '../paymentReceipt'
import { scanPaymentReceipt } from '../scanPaymentReceipt'
import { createPilotTracker } from '../pilotMetrics'

describe('comprobantes de Pago Móvil', () => {
  it.each([
    ['1.528,55', 152855], ['1,528.55', 152855], ['500,00', 50000], ['1.000', 100000],
    ['0,01', 1], ['42', 4200], ['0', null], ['1,2,3', null], ['1.2345', null], ['abc', null],
  ])('convierte %s a unidades menores', (value, expected) => {
    expect(parseReceiptAmount(value)).toBe(expected)
  })

  it('extrae solo campos reconocidos y rechaza alternativas ambiguas', () => {
    expect(parsePaymentReceipt('Pago Móvil\nMonto Bs. 1.528,55\nFecha 16/12/2026\nReferencia 12345678')).toEqual({
      amountMinor: 152855, currency: 'VES', date: '2026-12-16', reference: '12345678',
    })
    expect(parsePaymentReceipt('Importe USD 12.50\nFecha 2026-02-31\nRef. 12345')).toEqual({
      amountMinor: 1250, currency: 'USD', date: null, reference: '12345',
    })
    expect(parsePaymentReceipt('Monto Bs. 10,00\nTotal USD 20.00\n01/12/2026\n02/12/2026')).toEqual({
      amountMinor: null, currency: null, date: null, reference: null,
    })
    expect(parsePaymentReceipt('Referencia 12345678\nSaldo 9876')).toEqual({
      amountMinor: null, currency: null, date: null, reference: '12345678',
    })
    expect(parsePaymentReceipt('Monto Bs. -100').amountMinor).toBeNull()
    expect(parsePaymentReceipt('Monto 16/12/2026').amountMinor).toBeNull()
    expect(parsePaymentReceipt('Monto $ 100').currency).toBeNull()
  })

  it('rechaza archivos no admitidos antes de iniciar el lector', async () => {
    const signal = new AbortController().signal
    await expect(scanPaymentReceipt(new File(['x'], 'image.svg', { type: 'image/svg+xml' }), signal)).rejects.toThrow('PNG, JPG o WebP')
    await expect(scanPaymentReceipt(new File([], 'image.png', { type: 'image/png' }), signal)).rejects.toThrow('PNG, JPG o WebP')
    await expect(scanPaymentReceipt(new File([new Uint8Array(8 * 1024 * 1024 + 1)], 'image.png', { type: 'image/png' }), signal)).rejects.toThrow('PNG, JPG o WebP')
  })

  it('atribuye solo un guardado OCR por captura, incluso al reintentar', () => {
    const storage = new Map<string, string>()
    const tracker = createPilotTracker({
      storage: () => ({ getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => { storage.set(k, v) }, removeItem: (k) => { storage.delete(k) } }),
      now: () => Date.parse('2026-12-16T12:00:00Z'), randomId: () => '123e4567-e89b-42d3-a456-426614174000',
    })
    tracker.setConsent(true); tracker.ocrCompleted(); tracker.ocrCorrected()
    const finish = tracker.startCapture()!
    finish(true, true, true); finish(true, true, true)
    const day = tracker.exportSummary()!.days['2026-12-16']
    expect(day.counts.ocr_completed).toBe(1)
    expect(day.counts.ocr_corrected).toBe(1)
    expect(day.ocrConfirmed).toBe(1)
  })
})
