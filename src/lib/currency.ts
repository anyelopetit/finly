// ============================================================
// Finly — Currency metadata
// One place to answer: what does this currency look like, how
// many decimals does it have and how do we format it.
// ============================================================

import type { Currency } from '@/types'

export const CURRENCIES: Currency[] = ['USD', 'VES', 'USDT', 'EUR']
export const ACCOUNT_CURRENCIES: Currency[] = ['USD', 'VES', 'USDT', 'EUR']

export interface CurrencyMeta {
  code: Currency
  label: string
  short: string
  symbol: string
  emoji: string
  decimals: number
  /** Minor units stored per major unit. */
  scale: number
  locale: string
  /** True when the currency has a free tier. */
  free: boolean
}

export const CURRENCY_META: Record<Currency, CurrencyMeta> = {
  USD: {
    code: 'USD',
    label: 'Dólares',
    short: 'USD',
    symbol: '$',
    emoji: '💵',
    decimals: 2,
    scale: 100,
    locale: 'en-US',
    free: true,
  },
  VES: {
    code: 'VES',
    label: 'Bolívares',
    short: 'VES',
    symbol: 'Bs.',
    emoji: '🇻🇪',
    decimals: 2,
    scale: 100,
    locale: 'es-VE',
    free: true,
  },
  USDT: {
    code: 'USDT',
    label: 'USDT',
    short: 'USDT',
    symbol: '₮',
    emoji: '🪙',
    decimals: 2,
    scale: 100,
    locale: 'es-VE',
    free: true,
  },
  EUR: {
    code: 'EUR',
    label: 'Euros',
    short: 'EUR',
    symbol: '€',
    emoji: '💶',
    decimals: 2,
    scale: 100,
    locale: 'es-VE',
    free: true,
  },
}

export const isCurrency = (value: unknown): value is Currency =>
  typeof value === 'string' && (CURRENCIES as string[]).includes(value)

export const currencyMeta = (currency: Currency): CurrencyMeta =>
  CURRENCY_META[currency] ?? CURRENCY_META.USD

export const currencyLabel = (currency: Currency): string => currencyMeta(currency).label

export const currencySymbol = (currency: Currency): string => currencyMeta(currency).symbol

/**
 * Global privacy switch. When the user hides amounts, every formatter in the app
 * masks the value without needing to thread a prop through every component.
 */
let amountsHiddenGlobally = false

export const setAmountsHidden = (hidden: boolean) => {
  amountsHiddenGlobally = hidden
}

export const areAmountsHidden = () => amountsHiddenGlobally

/** Formats a value already expressed in major units (e.g. 12.5 → $12.50). */
export const formatMajor = (
  amount: number,
  currency: Currency,
  options?: { minimumFractionDigits?: number; maximumFractionDigits?: number }
): string => {
  if (amountsHiddenGlobally) return '••••••'
  const meta = currencyMeta(currency)
  const min = options?.minimumFractionDigits ?? meta.decimals
  const max = options?.maximumFractionDigits ?? meta.decimals
  const safe = Number.isFinite(amount) ? amount : 0

  const number = new Intl.NumberFormat(meta.locale, {
    minimumFractionDigits: min,
    maximumFractionDigits: max,
  }).format(safe)

  if (currency === 'USD') return `$${number}`
  if (currency === 'VES') return `Bs. ${number}`
  if (currency === 'EUR') return `€${number}`
  return `₮ ${number}`
}

/** Formats a value stored in minor units (e.g. 1250 → $12.50). */
export const formatMinor = (
  minor: number,
  currency: Currency,
  options?: { minimumFractionDigits?: number; maximumFractionDigits?: number }
): string => formatMajor((Number.isFinite(minor) ? minor : 0) / currencyMeta(currency).scale, currency, options)
