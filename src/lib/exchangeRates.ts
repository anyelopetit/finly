import type { Currency, ExchangeRateRecord, RateQuote, RateSource } from '@/types'

const LOCAL_API_URL = '/api/bcv-rate'
const BCV_API_URL = 'https://bcv.today/api/v1/rate.json'

export interface BcvApiResponse {
  USD?: number | string
  EUR?: number | string
  CNY?: number | string
  TRY?: number | string
  RUB?: number | string
  effective_date?: string
  date?: string
  timestamp?: number
  fetched_at?: string
  provider?: string
  precision?: number
  error?: string
}

// Initial fallback seeds (November 2026 realistic BCV history)
export const INITIAL_RATES_HISTORY: ExchangeRateRecord[] = [
  {
    id: 'rate-bcv-2026-11-19-usd',
    source: 'BCV',
    currency: 'USD',
    price: 915.5025,
    effective_date: '2026-11-19',
    fetched_at: '2026-11-19T16:30:00Z',
    is_stale: false,
  },
  {
    id: 'rate-bcv-2026-11-20-usd',
    source: 'BCV',
    currency: 'USD',
    price: 916.854,
    effective_date: '2026-11-20',
    fetched_at: '2026-11-20T16:30:00Z',
    is_stale: false,
  },
  {
    id: 'rate-bcv-2026-11-21-usd',
    source: 'BCV',
    currency: 'USD',
    price: 917.7751,
    effective_date: '2026-11-21',
    fetched_at: '2026-11-21T16:30:00Z',
    is_stale: false,
  },
  {
    id: 'rate-bcv-2026-11-24-usd',
    source: 'BCV',
    currency: 'USD',
    price: 919.8227,
    effective_date: '2026-11-24',
    fetched_at: '2026-11-24T12:00:00Z',
    is_stale: false,
  },
]

export const DEFAULT_USD_RATE = 919.8227
export const DEFAULT_EUR_RATE = 1001.35
export const DEFAULT_EFFECTIVE_DATE = '2026-11-24'

/**
 * Builds the canonical per-currency quote from a stored record.
 * Each currency keeps its own status so a stale USDT quote never hides a fresh
 * BCV USD rate.
 */
export function toRateQuote(record: ExchangeRateRecord): RateQuote {
  const currency: Currency =
    record.currency === 'CNY' ? 'USD' : (record.currency as Currency)
  const source: RateQuote['source'] =
    record.source === 'BANCO' ? 'MANUAL' : record.source

  return {
    currency,
    rateToVES: record.price,
    source,
    effectiveAt: record.effective_date,
    fetchedAt: record.fetched_at,
    status:
      source === 'MANUAL'
        ? 'manual'
        : record.is_stale
          ? 'stale'
          : 'fresh',
  }
}

/**
 * Parses numeric rates which may arrive as numbers or strings with commas.
 */
export function parseRateValue(value: unknown): number | null {
  if (typeof value === 'number' && !isNaN(value) && value > 0) {
    return value
  }
  if (typeof value === 'string') {
    let cleaned = value.replace(/[^\d.,]/g, '').trim()
    if (!cleaned) return null
    const hasComma = cleaned.includes(',')
    const hasDot = cleaned.includes('.')
    if (hasComma && hasDot) {
      const decimalSep = cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.') ? ',' : '.'
      const thousandSep = decimalSep === ',' ? '.' : ','
      cleaned = cleaned.split(thousandSep).join('').replace(decimalSep, '.')
    } else if (hasComma) {
      cleaned = cleaned.replace(',', '.')
    }
    const parsed = parseFloat(cleaned)
    if (!isNaN(parsed) && parsed > 0) return parsed
  }
  return null
}

/**
 * Converts a minor-unit amount between VES and a USD-pegged currency using the
 * movement's frozen rate. All supported currencies use 2 decimals, so the scale
 * cancels out and only the rate applies.
 */
export function calculateEquivalent(
  amountMinor: number,
  currency: Currency,
  exchangeRate: number
): number {
  if (!amountMinor || isNaN(amountMinor) || !exchangeRate || exchangeRate <= 0) return 0
  if (currency === 'VES') {
    return Math.round(amountMinor / exchangeRate)
  }
  return Math.round(amountMinor * exchangeRate)
}

/**
 * Fetches the latest BCV official rate from the cached JSON API.
 * Never scrapes directly on the client. Returns structured records.
 */
async function fetchRatePayload(): Promise<BcvApiResponse> {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 7000)

  try {
    // Preferred path: our backend proxy (cached, no browser scraping).
    try {
      const local = await fetch(LOCAL_API_URL, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
        cache: 'default',
      })
      if (local.ok) {
        const payload: BcvApiResponse = await local.json()
        if (payload && !payload.error) return payload
      }
    } catch {
      // Fall through to the public cached JSON mirror.
    }

    const response = await fetch(BCV_API_URL, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
      cache: 'default',
    })
    if (!response.ok) {
      throw new Error(`BCV API HTTP ${response.status}`)
    }
    return (await response.json()) as BcvApiResponse
  } finally {
    clearTimeout(timeoutId)
  }
}

export async function fetchLatestBcvRates(): Promise<{
  usdRecord: ExchangeRateRecord
  eurRecord?: ExchangeRateRecord
  raw: BcvApiResponse
}> {
  try {
    const data = await fetchRatePayload()
    const nowIso = new Date().toISOString()
    const effectiveDate = data.effective_date || data.date || nowIso.split('T')[0]

    const parsedUsd = parseRateValue(data.USD) || DEFAULT_USD_RATE
    const parsedEur = parseRateValue(data.EUR)

    const usdRecord: ExchangeRateRecord = {
      id: `rate-bcv-${effectiveDate}-usd`,
      source: 'BCV',
      currency: 'USD',
      price: parsedUsd,
      effective_date: effectiveDate,
      fetched_at: nowIso,
      is_stale: false,
    }

    let eurRecord: ExchangeRateRecord | undefined
    if (parsedEur) {
      eurRecord = {
        id: `rate-bcv-${effectiveDate}-eur`,
        source: 'BCV',
        currency: 'EUR',
        price: parsedEur,
        effective_date: effectiveDate,
        fetched_at: nowIso,
        is_stale: false,
      }
    }

    return { usdRecord, eurRecord, raw: data }
  } catch (err) {
    throw err
  }
}
