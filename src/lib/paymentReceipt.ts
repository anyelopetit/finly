import type { Currency } from '@/types'

export interface PaymentReceiptDraft {
  amountMinor: number | null
  currency: Currency | null
  date: string | null
  reference: string | null
}

export function parseReceiptAmount(raw: string): number | null {
  const value = raw.trim()
  if (!/^\d[\d.,]*$/.test(value)) return null
  const separator = Math.max(value.lastIndexOf(','), value.lastIndexOf('.'))
  const fraction = separator >= 0 ? value.slice(separator + 1) : ''
  const decimal = fraction.length > 0 && fraction.length <= 2
  const whole = decimal ? value.slice(0, separator) : value
  if (!/^\d+$/.test(whole) && !/^\d{1,3}([.,]\d{3})+$/.test(whole)) return null
  if (decimal && !/^\d{1,2}$/.test(fraction)) return null
  const minor = Number(whole.replace(/[.,]/g, '') + (decimal ? fraction.padEnd(2, '0') : '00'))
  return Number.isSafeInteger(minor) && minor > 0 && minor <= 99_999_999_999 ? minor : null
}

function receiptDate(raw: string): string | null {
  const parts = raw.includes('/') ? raw.split('/').reverse() : raw.split('-')
  const [year, month, day] = parts
  const iso = `${year}-${month}-${day}`
  const date = new Date(iso + 'T00:00:00Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === iso ? iso : null
}

export function parsePaymentReceipt(text: string): PaymentReceiptDraft {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  const candidates = lines.filter((line) => /\b(monto|importe|total)\b/i.test(line))
    .map((line) => {
      const tail = line.replace(/^.*?\b(monto|importe|total)\b/i, '')
      const numbers = [...tail.matchAll(/\d[\d.,]*/g)]
      const safeAmount = numbers.length === 1 && !/\d[/-]\d|[-+]\s*\d/.test(tail)
      const currencies = [
        /\b(bs\.?|ves|bol[ií]vares)\b/i.test(tail) ? 'VES' : null,
        /\b(usd|d[oó]lares)\b|us\$/.test(tail.toLowerCase()) ? 'USD' : null,
        /\b(eur|euros)\b|€/.test(tail.toLowerCase()) ? 'EUR' : null,
        /\busdt\b/i.test(tail) ? 'USDT' : null,
      ].filter((c): c is Currency => c !== null)
      return { amount: safeAmount ? parseReceiptAmount(numbers[0][0]) : null, currency: currencies.length === 1 ? currencies[0] : null }
    })
  const unique = <T,>(values: (T | null)[]): T | null => {
    const found = [...new Set(values.filter((v): v is T => v !== null))]
    return found.length === 1 ? found[0] : null
  }
  const dates = lines.flatMap((line) => [...line.matchAll(/\b(?:\d{2}\/\d{2}\/\d{4}|\d{4}-\d{2}-\d{2})\b/g)].map((m) => receiptDate(m[0])))
  const references = lines.flatMap((line) => {
    const match = line.match(/\b(?:referencia|ref\.?)\s*[:#-]?\s*(\d{4,20})\b/i)
    return match ? [match[1]] : []
  })
  return { amountMinor: unique(candidates.map((c) => c.amount)), currency: unique(candidates.map((c) => c.currency)),
    date: unique(dates), reference: unique(references) }
}
