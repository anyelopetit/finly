import { describe, expect, it } from 'vitest'
import { calculateAccountBalances, getSortedAccountPresets } from '@/lib/accounts'
import { ACCOUNT_CURRENCIES } from '@/lib/currency'
import type { Account, Currency, Transaction } from '@/types'

describe('monedas disponibles para cuentas', () => {
  it('ofrece métodos para cada moneda del piloto', () => {
    expect(ACCOUNT_CURRENCIES).toEqual(['USD', 'VES', 'USDT', 'EUR'])
    for (const currency of ACCOUNT_CURRENCIES) {
      const presets = getSortedAccountPresets(currency)
      expect(presets.length).toBeGreaterThan(0)
      expect(presets.every((preset) => preset.currency === currency)).toBe(true)
    }
  })
})

const account = (id: string, currency: Currency, initial = 0): Account => ({
  id,
  user_id: 'test-user',
  name: id,
  type: 'cash',
  provider: 'Efectivo',
  currency,
  initial_balance: initial,
  color: '#000000',
  icon: 'Wallet',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
})

const tx = (overrides: Partial<Transaction>): Transaction => ({
  id: `tx-${Math.random().toString(36).slice(2)}`,
  user_id: 'test-user',
  type: 'expense',
  nature: 'consumption',
  settlement_status: 'settled',
  amount: 0,
  currency: 'USD',
  category_id: 'cat-1',
  description: null,
  date: '2026-01-10',
  created_at: '2026-01-10T00:00:00Z',
  updated_at: '2026-01-10T00:00:00Z',
  ...overrides,
})

describe('accounts.ts — saldos nativos y transferencias', () => {
  it('suma el saldo inicial y los movimientos de la misma moneda', () => {
    const accounts = [account('usd', 'USD', 50000), account('ves', 'VES', 1000000)]
    const balances = calculateAccountBalances(accounts, [
      tx({ account_id: 'usd', type: 'income', amount: 25000, currency: 'USD' }),
      tx({ account_id: 'usd', type: 'expense', amount: 10000, currency: 'USD' }),
      tx({ account_id: 'ves', type: 'expense', amount: 250000, currency: 'VES' }),
    ])

    expect(balances.usd).toBe(65000)
    expect(balances.ves).toBe(750000)
  })

  it('redistribuye una transferencia sin duplicar el monto', () => {
    const accounts = [account('usd', 'USD', 100000), account('usdt', 'USDT', 0)]
    const balances = calculateAccountBalances(accounts, [
      tx({
        account_id: 'usd',
        type: 'expense',
        amount: 50000,
        currency: 'USD',
        transfer_id: 'tr-1',
        transfer_direction: 'out',
      }),
      tx({
        account_id: 'usdt',
        type: 'income',
        amount: 50000,
        currency: 'USDT',
        transfer_id: 'tr-1',
        transfer_direction: 'in',
      }),
    ])

    expect(balances.usd).toBe(50000)
    expect(balances.usdt).toBe(50000)
  })

  it('cuenta la comisión una sola vez en la cuenta de origen', () => {
    // Débito bruto 1.528,55 USD = 1.500,00 USDT + 5,00 comisión + 23,55 brecha.
    const accounts = [account('usd', 'USD', 200000), account('usdt', 'USDT', 0)]
    const balances = calculateAccountBalances(accounts, [
      tx({
        account_id: 'usd',
        type: 'expense',
        amount: 152855,
        currency: 'USD',
        transfer_id: 'tr-banesco-binance',
        transfer_direction: 'out',
      }),
      tx({
        account_id: 'usdt',
        type: 'income',
        amount: 150000,
        currency: 'USDT',
        transfer_id: 'tr-banesco-binance',
        transfer_direction: 'in',
      }),
    ])

    expect(balances.usd).toBe(200000 - 152855)
    expect(balances.usdt).toBe(150000)
  })

  it('revierte exactamente una transferencia al eliminarla', () => {
    const accounts = [account('usd', 'USD', 100000), account('ves', 'VES', 0)]
    const legs = [
      tx({
        account_id: 'usd',
        type: 'expense',
        amount: 40000,
        currency: 'USD',
        transfer_id: 'tr-2',
        transfer_direction: 'out',
      }),
      tx({
        account_id: 'ves',
        type: 'income',
        amount: 37200000,
        currency: 'VES',
        transfer_id: 'tr-2',
        transfer_direction: 'in',
      }),
    ]

    const before = calculateAccountBalances(accounts, [])
    const during = calculateAccountBalances(accounts, legs)
    const after = calculateAccountBalances(accounts, [])

    expect(before).toEqual(after)
    expect(during.usd).toBe(60000)
    expect(during.ves).toBe(37200000)
  })

  it('una entrada en otra moneda usa la tasa congelada del movimiento, no la de hoy', () => {
    const accounts = [account('usd', 'USD', 0)]
    const movement = tx({
      account_id: 'usd',
      type: 'income',
      amount: 93000000, // 930.000,00 VES
      currency: 'VES',
      exchange_rate: 930, // tasa del día del movimiento
      exchange_rate_date: '2026-01-10',
    })

    const balances = calculateAccountBalances(accounts, [movement])
    expect(balances.usd).toBe(100000) // 1.000,00 USD
  })

  it('asigna movimientos legacy sin cuenta a la primera cuenta de su moneda', () => {
    const accounts = [account('usd', 'USD', 0), account('ves', 'VES', 0)]
    const balances = calculateAccountBalances(accounts, [
      tx({ type: 'income', amount: 5000, currency: 'USD' }),
      tx({ type: 'income', amount: 800000, currency: 'VES' }),
    ])

    expect(balances.usd).toBe(5000)
    expect(balances.ves).toBe(800000)
  })
})
