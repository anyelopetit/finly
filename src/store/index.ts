import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Currency, ExchangeRateRecord, RateQuote } from '@/types'
import {
  DEFAULT_EFFECTIVE_DATE,
  DEFAULT_EUR_RATE,
  DEFAULT_USD_RATE,
  INITIAL_RATES_HISTORY,
  fetchLatestBcvRates,
  toRateQuote,
} from '@/lib/exchangeRates'
import { setAmountsHidden } from '@/lib/currency'

// ---- Privacy Store: hides/shows sensitive amounts ----
interface PrivacyState {
  isHidden: boolean
  toggle: () => void
  hide: () => void
  show: () => void
}

export const usePrivacyStore = create<PrivacyState>()(
  persist(
    (set) => ({
      isHidden: false,
      toggle: () => set((s) => ({ isHidden: !s.isHidden })),
      hide: () => set({ isHidden: true }),
      show: () => set({ isHidden: false }),
    }),
    { name: 'finly-privacy' }
  )
)

// Keep the plain formatter in sync so amounts are masked app-wide, even in
// components that do not read the privacy store directly.
setAmountsHidden(usePrivacyStore.getState().isHidden)
usePrivacyStore.subscribe((state) => setAmountsHidden(state.isHidden))

// ---- Currency Store: active display currency & BCV exchange rates ----
interface CurrencyState {
  activeCurrency: Currency
  exchangeRate: number // 1 USD = X VES
  eurRate: number // 1 EUR = X VES (BCV)
  usdtRate: number // 1 USDT = X VES (market / P2P)
  effectiveDate: string
  source: 'BCV' | 'MANUAL' | 'BINANCE_P2P'
  isStale: boolean
  isLoadingRates: boolean
  lastSyncAt: string | null
  ratesHistory: ExchangeRateRecord[]
  setActiveCurrency: (c: Currency) => void
  setExchangeRate: (rate: number) => void
  setManualRate: (rate: number) => void
  setUsdtRate: (rate: number) => void
  syncRates: (force?: boolean) => Promise<void>
}

export function selectRateQuotes(state: Pick<CurrencyState, 'ratesHistory' | 'isStale' | 'exchangeRate' | 'eurRate' | 'usdtRate'>): Record<'USD' | 'EUR' | 'USDT', RateQuote> {
  const quoteFor = (currency: 'USD' | 'EUR' | 'USDT'): RateQuote => {
    const price = { USD: state.exchangeRate, EUR: state.eurRate, USDT: state.usdtRate }[currency]
    const record = state.ratesHistory.find((rate) => rate.currency === currency && rate.price === price)
    if (!record) return {
      currency, rateToVES: Number.isFinite(price) && price > 0 ? price : 0,
      source: 'SEED', effectiveAt: '', fetchedAt: '',
      status: Number.isFinite(price) && price > 0 ? 'stale' : 'unavailable',
    }
    const quote = toRateQuote(record)
    if (state.isStale && quote.source === 'BCV') return { ...quote, status: 'stale' }
    return quote
  }
  return { USD: quoteFor('USD'), EUR: quoteFor('EUR'), USDT: quoteFor('USDT') }
}

export const useCurrencyStore = create<CurrencyState>()(
  persist(
    (set, get) => ({
      activeCurrency: 'USD',
      exchangeRate: DEFAULT_USD_RATE,
      eurRate: DEFAULT_EUR_RATE,
      usdtRate: DEFAULT_USD_RATE,
      effectiveDate: DEFAULT_EFFECTIVE_DATE,
      source: 'BCV',
      isStale: false,
      isLoadingRates: false,
      lastSyncAt: null,
      ratesHistory: INITIAL_RATES_HISTORY,

      setActiveCurrency: (activeCurrency) => set({ activeCurrency }),

      setExchangeRate: (exchangeRate) => set({ exchangeRate }),

      setUsdtRate: (rate) => {
        const parsed = Number(rate)
        if (!Number.isFinite(parsed) || parsed <= 0) return
        const nowIso = new Date().toISOString()
        const record: ExchangeRateRecord = {
          id: `rate-market-${Date.now()}`,
          source: 'BINANCE_P2P',
          currency: 'USDT',
          price: parsed,
          effective_date: nowIso.split('T')[0],
          fetched_at: nowIso,
          is_stale: false,
        }
        set((state) => ({
          usdtRate: parsed,
          ratesHistory: [record, ...state.ratesHistory],
        }))
      },

      setManualRate: (rate) => {
        const nowIso = new Date().toISOString()
        const today = nowIso.split('T')[0]
        const manualRecord: ExchangeRateRecord = {
          id: `rate-manual-${Date.now()}`,
          source: 'MANUAL',
          currency: 'USD',
          price: rate,
          effective_date: today,
          fetched_at: nowIso,
          is_stale: false,
        }
        set((state) => ({
          exchangeRate: rate,
          effectiveDate: today,
          source: 'MANUAL',
          isStale: false,
          ratesHistory: [manualRecord, ...state.ratesHistory],
        }))
      },

      syncRates: async (force = false) => {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          set({ isStale: true, isLoadingRates: false })
          return
        }
        const state = get()
        const nowMs = Date.now()
        // Deduplicate requests: don't poll if synced in the last 15 minutes unless forced
        if (!force && state.lastSyncAt) {
          const lastSyncMs = new Date(state.lastSyncAt).getTime()
          if (nowMs - lastSyncMs < 15 * 60 * 1000) {
            return
          }
        }

        set({ isLoadingRates: true })
        try {
          const { usdRecord, eurRecord } = await fetchLatestBcvRates()
          const currentHistory = get().ratesHistory

          // Deduplicate: check if this effective_date + currency + source exists
          const existingIndex = currentHistory.findIndex(
            (r) =>
              r.effective_date === usdRecord.effective_date &&
              r.currency === usdRecord.currency &&
              r.source === usdRecord.source
          )

          let updatedHistory = [...currentHistory]
          if (existingIndex >= 0) {
            // Update the existing entry if price changed or update timestamp
            updatedHistory[existingIndex] = usdRecord
          } else {
            // Insert at beginning
            updatedHistory = [usdRecord, ...updatedHistory]
          }

          if (eurRecord) {
            const eurIdx = updatedHistory.findIndex(
              (r) =>
                r.effective_date === eurRecord.effective_date &&
                r.currency === eurRecord.currency &&
                r.source === eurRecord.source
            )
            if (eurIdx >= 0) {
              updatedHistory[eurIdx] = eurRecord
            } else {
              updatedHistory = [eurRecord, ...updatedHistory]
            }
          }

          set({
            exchangeRate: usdRecord.price,
            eurRate: eurRecord?.price ?? get().eurRate,
            effectiveDate: usdRecord.effective_date,
            source: 'BCV',
            isStale: false,
            isLoadingRates: false,
            lastSyncAt: new Date().toISOString(),
            ratesHistory: updatedHistory,
          })
        } catch {
          // Keep last good value and mark as stale
          set({
            isStale: true,
            isLoadingRates: false,
          })
        }
      },
    }),
    { name: 'finly-currency' }
  )
)

// ---- UI Store: global transient UI state ----
interface UIState {
  notice: string
  showNotice: (message: string) => void
  clearNotice: () => void
  dashboardAccountId: string | null
  setDashboardAccountId: (id: string | null) => void
  refundTarget: { parentId?: string; refundId?: string } | null
  openRefund: (target?: { parentId?: string; refundId?: string }) => void
  closeRefund: () => void
  isAddTransactionOpen: boolean
  addTransactionType: 'expense' | 'income' | 'transfer'
  openAddTransaction: () => void
  openAddTransactionAs: (type: 'expense' | 'income' | 'transfer') => void
  closeAddTransaction: () => void
  isPlusSheetOpen: boolean
  plusSheetContext: string | null
  openPlusSheet: (context?: string) => void
  closePlusSheet: () => void
  activeBottomTab: string
  setActiveBottomTab: (tab: string) => void
  lastCreatedTransactionId: string | null
  setLastCreatedTransactionId: (id: string | null) => void
}

export const useUIStore = create<UIState>()((set) => ({
  notice: '',
  showNotice: (notice) => set({ notice }),
  clearNotice: () => set({ notice: '' }),
  dashboardAccountId: null,
  setDashboardAccountId: (dashboardAccountId) => set({ dashboardAccountId }),
  refundTarget: null,
  openRefund: (target = {}) => set({ refundTarget: target, isAddTransactionOpen: false, isPlusSheetOpen: false }),
  closeRefund: () => set({ refundTarget: null }),
  isAddTransactionOpen: false,
  addTransactionType: 'expense',
  openAddTransaction: () => set({ isAddTransactionOpen: true, addTransactionType: 'expense' }),
  openAddTransactionAs: (addTransactionType) => set({ isAddTransactionOpen: true, addTransactionType }),
  closeAddTransaction: () => set({ isAddTransactionOpen: false }),
  isPlusSheetOpen: false,
  plusSheetContext: null,
  openPlusSheet: (plusSheetContext) => set({ isPlusSheetOpen: true, plusSheetContext: plusSheetContext ?? null }),
  closePlusSheet: () => set({ isPlusSheetOpen: false, plusSheetContext: null }),
  activeBottomTab: 'inicio',
  setActiveBottomTab: (activeBottomTab) => set({ activeBottomTab }),
  lastCreatedTransactionId: null,
  setLastCreatedTransactionId: (lastCreatedTransactionId) => set({ lastCreatedTransactionId }),
}))

export { useEntitlementsStore, useIsPlus, buildActivationCode, FREE_ACCOUNT_LIMIT } from './entitlementsStore'

export { useDataStore } from './dataStore'
