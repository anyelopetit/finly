import { describe, expect, it } from 'vitest'
import { parseBcvQuotes, parseRateValue, toRateQuote } from '@/lib/exchangeRates'
import type { ExchangeRateRecord } from '@/types'

const record = (overrides: Partial<ExchangeRateRecord> = {}): ExchangeRateRecord => ({
  id: 'rate-1',
  source: 'BCV',
  currency: 'USD',
  price: 930.1234,
  effective_date: '2026-12-15',
  fetched_at: '2026-12-15T12:00:00Z',
  is_stale: false,
  ...overrides,
})

describe('exchangeRates.ts — tasas como cotizaciones independientes', () => {
  it('parsea números, comas y separadores de miles', () => {
    expect(parseRateValue(930)).toBe(930)
    expect(parseRateValue('930,1234')).toBe(930.1234)
    expect(parseRateValue('1.066,89')).toBe(1066.89)
    expect(parseRateValue('1,066.89')).toBe(1066.89)
    expect(parseRateValue('')).toBeNull()
    expect(parseRateValue('abc')).toBeNull()
    expect(parseRateValue(0)).toBeNull()
  })

  it('conserva fuente, fecha valor y estado de cada moneda', () => {
    const usd = toRateQuote(record())
    expect(usd).toMatchObject({
      currency: 'USD',
      rateToVES: 930.1234,
      source: 'BCV',
      effectiveAt: '2026-12-15',
      status: 'fresh',
    })

    const usdt = toRateQuote(
      record({ currency: 'USDT', source: 'BINANCE_P2P', price: 1066.89 })
    )
    expect(usdt.currency).toBe('USDT')
    expect(usdt.source).toBe('BINANCE_P2P')
  })

  it('marca manual, stale y no mezcla la frescura entre monedas', () => {
    const manual = toRateQuote(record({ source: 'MANUAL' }))
    expect(manual.status).toBe('manual')

    const stale = toRateQuote(record({ currency: 'EUR', is_stale: true }))
    expect(stale.status).toBe('stale')

    const fresh = toRateQuote(record({ currency: 'USD' }))
    expect(fresh.status).toBe('fresh')
  })
})

describe('respuesta parcial de cotizaciones', () => {
  it.each([{}, { EUR: 1101 }, { USD: 930, date: '2026-02-30' }, { USD: '-44', date: '2026-12-17' }])('rechaza %j sin inventar fecha o tasa', (data) => {
    expect(() => parseBcvQuotes(data)).toThrow()
  })
  it.each([undefined, 0, -10, Infinity, '930 Bs', '1e3', '930.40.50'])('no fabrica USD con %s', (USD) => {
    const now = new Date('2026-12-17T12:00:00Z')
    const quotes = parseBcvQuotes({ USD, EUR: '1100,5', date: '2026-12-17' }, now)
    expect(quotes.usdRecord).toBeUndefined()
    expect(quotes.eurRecord).toMatchObject({ currency: 'EUR', price: 1100.5, is_stale: false })
  })
})
