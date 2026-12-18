import { describe, expect, it, vi } from 'vitest'
import { selectRateQuotes, useCurrencyStore } from '@/store'

describe('cotizaciones activas', () => {
  it('identifica como referencia desactualizada una tasa sin historial', () => {
    const quotes = selectRateQuotes({
      ...useCurrencyStore.getState(), ratesHistory: [], exchangeRate: 930, eurRate: 1100, usdtRate: 0,
    })
    expect(quotes.USD).toMatchObject({ rateToVES: 930, source: 'SEED', status: 'stale' })
    expect(quotes.EUR).toMatchObject({ rateToVES: 1100, source: 'SEED', status: 'stale' })
    expect(quotes.USDT).toMatchObject({ rateToVES: 0, status: 'unavailable' })
  })

  it('conserva la fuente manual aunque la sincronización esté desactualizada', () => {
    const state = useCurrencyStore.getState()
    const record = { id: 'manual', source: 'MANUAL' as const, currency: 'USD' as const,
      price: 950, effective_date: '2026-12-16', fetched_at: '2026-12-16T12:00:00Z', is_stale: false }
    expect(selectRateQuotes({ ...state, exchangeRate: 950, ratesHistory: [record], isStale: true }).USD)
      .toMatchObject({ source: 'MANUAL', status: 'manual', rateToVES: 950 })
  })
})

it('mantiene EUR vigente cuando solo llega EUR y USD queda pendiente', async () => {
  const now = new Date().toISOString().slice(0, 10)
  const original = useCurrencyStore.getState()
  const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ EUR: 1101, date: now }) })
  vi.stubGlobal('fetch', fetch)
  try {
    useCurrencyStore.setState({ ...original, exchangeRate: 930, ratesHistory: [{
      id: 'usd', currency: 'USD', source: 'BCV', price: 930, effective_date: now, fetched_at: now + 'T00:00:00Z',
    }] })
    await useCurrencyStore.getState().syncRates(true)
    const quotes = selectRateQuotes(useCurrencyStore.getState())
    expect(quotes.USD.status).toBe('stale')
    expect(quotes.EUR).toMatchObject({ status: 'fresh', rateToVES: 1101, source: 'BCV' })
  } finally { useCurrencyStore.setState(original); vi.unstubAllGlobals() }
})
