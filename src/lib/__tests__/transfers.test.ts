import { describe, expect, it } from 'vitest'
import { buildTransfer, linkTransfer, unlinkTransferRecords } from '@/lib/transfers'
import { calculateAccountPositions } from '@/lib/accounts'
import { sumExpenses, sumIncome } from '@/lib/calculations'
import type { Account, Transaction } from '@/types'

const date = '2026-01-10'
const account = (id: string, currency: Account['currency']): Account => ({
  id, user_id: 'test', name: id, provider: id, type: 'cash', currency, initial_balance: 200000,
  color: '#000000', icon: 'Wallet', created_at: date, updated_at: date,
})
const accounts = [account('Banpa', 'USD'), account('Binance', 'USDT')]
const fx = { usd: 930, usdt: 930, eur: 1000 }
const tx = (overrides: Partial<Transaction>): Transaction => ({
  id: 'out', user_id: 'test', type: 'expense', nature: 'consumption', settlement_status: 'settled',
  amount: 152855, currency: 'USD', account_id: 'Banpa', category_id: 'cat', description: 'Pago',
  date, time: '14:30', exchange_rate: 930, market_rate: 930, eur_rate: 1000,
  created_at: date, updated_at: date, ...overrides,
})
const original = [tx({}), tx({ id: 'in', type: 'income', nature: 'earnings', amount: 150000,
  currency: 'USDT', account_id: 'Binance', description: 'Abono' })]

describe('transferencias y conciliación', () => {
  it('conserva el débito bruto, separa brecha y comisión y revierte los originales', () => {
    const linked = linkTransfer({ outTxId: 'out', inTxId: 'in', policy: 'custom_fee', feeMinor: 500 }, original, accounts, fx)
    expect(linked.transfer).toMatchObject({ amount_out: 150000, fee_amount: 500, fx_spread_minor: 2355 })
    expect(linked.legs[0]).toMatchObject({ amount: 152855, transfer_fee_minor: 500 })
    expect(linked.legs[1].transfer_fee_minor).toBeUndefined()
    expect(calculateAccountPositions(accounts, linked.legs).Banpa.ledgerBalance).toBe(47145)
    expect(calculateAccountPositions(accounts, linked.legs).Binance.ledgerBalance).toBe(350000)
    expect(sumExpenses(linked.legs)).toBe(500)
    expect(sumIncome(linked.legs)).toBe(0)
    expect(unlinkTransferRecords(linked.transfer, linked.legs)).toEqual(original)
  })

  it('usa la tasa P2P histórica y cuenta la comisión solo en la salida', () => {
    const { transfer, legs } = buildTransfer({ from_account_id: 'Banpa', to_account_id: 'Binance',
      amount: 1500, source_total: 1528.55, fee: 5, date, exchange_rate: 930, market_rate: 1023 }, accounts, 'test', fx)
    expect(transfer.amount_out).toBe(165000)
    expect(transfer.fx_spread_minor).toBe(-12645)
    expect(sumExpenses([legs[0], { ...legs[1], transfer_fee_minor: 500 }])).toBe(500)
    expect(legs[0].amount).toBe(152855)
    expect(unlinkTransferRecords(transfer, legs)[0].amount).toBe(152855)
  })

  it.each(['pending', 'cancelled'] as const)('rechaza salidas %s', (settlement_status) => {
    expect(() => linkTransfer({ outTxId: 'out', inTxId: 'in', policy: 'fx_spread' },
      [{ ...original[0], settlement_status }, original[1]], accounts, fx)).toThrow()
  })

  it.each(['refund', 'receivable_principal', 'payable_principal', 'write_off'] as const)('excluye %s', (nature) => {
    expect(() => linkTransfer({ outTxId: 'out', inTxId: 'in', policy: 'fx_spread' },
      [{ ...original[0], nature }, original[1]], accounts, fx)).toThrow()
  })

  it('rechaza cuentas iguales, vínculos previos y montos inválidos', () => {
    const input = { from_account_id: 'Banpa', to_account_id: 'Binance', amount: 1500, date }
    expect(() => buildTransfer({ ...input, to_account_id: 'Banpa' }, accounts, 'test', fx)).toThrow()
    expect(() => buildTransfer({ ...input, amount: 0 }, accounts, 'test', fx)).toThrow()
    expect(() => buildTransfer({ ...input, source_total: 10, fee: 10 }, accounts, 'test', fx)).toThrow()
    expect(() => linkTransfer({ outTxId: 'out', inTxId: 'in', policy: 'fx_spread' },
      [{ ...original[0], transfer_id: 'existing' }, original[1]], accounts, fx)).toThrow()
  })
})
