// ============================================================
// Finly — FX conversion
// Every cross-currency number in the app goes through this file.
// Amounts are integer minor units; rates are "VES per 1 unit".
// ============================================================

import type { Currency, Transaction } from '@/types'
import { DEFAULT_EUR_RATE, DEFAULT_USD_RATE } from '@/lib/exchangeRates'
import { currencyMeta } from '@/lib/currency'

/** Default USDT market rate, kept close to the official USD rate. */
export const DEFAULT_USDT_RATE = DEFAULT_USD_RATE

export interface FxSnapshot {
  /** VES per 1 USD (BCV). */
  usd: number
  /** VES per 1 USDT (market / P2P). */
  usdt: number
  /** VES per 1 EUR (BCV). */
  eur?: number
}

export const DEFAULT_FX: FxSnapshot = {
  usd: DEFAULT_USD_RATE,
  usdt: DEFAULT_USDT_RATE,
  eur: DEFAULT_EUR_RATE,
}

export const normalizeRate = (value: unknown): number => {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? value : 0
  }
  if (typeof value !== 'string') return 0

  let text = value.trim().replace(/\s/g, '').replace(/[^\d.,]/g, '')
  if (!text) return 0

  const hasComma = text.includes(',')
  const hasDot = text.includes('.')
  if (hasComma && hasDot) {
    // Whichever separator comes last is the decimal one.
    const decimalSep = text.lastIndexOf(',') > text.lastIndexOf('.') ? ',' : '.'
    const thousandSep = decimalSep === ',' ? '.' : ','
    text = text.split(thousandSep).join('').replace(decimalSep, '.')
  } else if (hasComma) {
    text = text.replace(',', '.')
  }

  const parsed = Number(text)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
}

/** VES per one unit of `currency`. VES itself is the base. */
export const vesPerUnit = (currency: Currency, fx: FxSnapshot): number => {
  if (currency === 'VES') return 1
  if (currency === 'USDT') return normalizeRate(fx.usdt) || DEFAULT_FX.usdt
  if (currency === 'EUR') return normalizeRate(fx.eur) || DEFAULT_EUR_RATE
  return normalizeRate(fx.usd) || DEFAULT_FX.usd
}

/**
 * Converts an amount in integer minor units from one currency to another.
 * The intermediate value is always VES, so USD ↔ USDT never invents a rate.
 */
export const convertMinor = (
  minor: number,
  from: Currency,
  to: Currency,
  fx: FxSnapshot
): number => {
  if (!Number.isFinite(minor)) return 0
  if (from === to) return Math.round(minor)

  const fromScale = currencyMeta(from).scale
  const toScale = currencyMeta(to).scale
  // Normalize to major units before applying the rate so scales stay honest.
  const major = minor / fromScale
  const inVes = major * vesPerUnit(from, fx)
  const converted = inVes / vesPerUnit(to, fx)
  return Math.round(converted * toScale)
}

/** Converts a major-unit value between currencies. */
export const convertMajor = (
  amount: number,
  from: Currency,
  to: Currency,
  fx: FxSnapshot
): number => {
  if (from === to) return amount
  const inVes = amount * vesPerUnit(from, fx)
  return inVes / vesPerUnit(to, fx)
}

/** The rate snapshot that belongs to a movement, with an app-level fallback. */
export const fxForTransaction = (
  transaction: Pick<Transaction, 'exchange_rate' | 'market_rate' | 'eur_rate'> | null | undefined,
  fallback: FxSnapshot
): FxSnapshot => ({
  usd: normalizeRate(transaction?.exchange_rate) || fallback.usd,
  usdt: normalizeRate(transaction?.market_rate) || fallback.usdt,
  eur: normalizeRate(transaction?.eur_rate) || fallback.eur,
})

/** Adds up entries that may live in different currencies. */
export const sumMinorIn = (
  entries: Array<{ amount: number; currency: Currency }>,
  target: Currency,
  fx: FxSnapshot
): number =>
  entries.reduce(
    (total, entry) => total + convertMinor(entry.amount, entry.currency, target, fx),
    0
  )

/** Formats a rate for display (VES per unit). */
export const formatRateValue = (rate: number): string =>
  new Intl.NumberFormat('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(Number.isFinite(rate) && rate > 0 ? rate : 0)
