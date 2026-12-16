import { describe, expect, it } from 'vitest'
import { calculateAccountPositions } from '@/lib/accounts'
import { sumExpenses, sumIncome } from '@/lib/calculations'
import { buildTransfer, transitionTransfer } from '@/lib/transfers'
import { buildRefund } from '@/lib/refunds'
import type { Account, Transaction } from '@/types'

const date = '2026-12-01'
const account = (id: string, balance: number): Account => ({
  id, user_id: 'test', name: id, provider: id, type: 'cash', currency: 'USD', initial_balance: balance,
  color: '#000000', icon: 'Wallet', created_at: date, updated_at: date,
})
const accounts = [account('a', 100000), account('b', 0)]
const tx = (overrides: Partial<Transaction>): Transaction => ({
  id: 'out', user_id: 'test', type: 'expense', nature: 'consumption', settlement_status: 'pending',
  amount: 10000, currency: 'USD', account_id: 'a', category_id: 'cat', description: null,
  date, created_at: date, updated_at: date, exchange_rate: 930, market_rate: 1000, eur_rate: 1100, ...overrides,
})
const pendingOut = tx({})
const pendingIn = tx({ id: 'in', type: 'income', nature: 'earnings', amount: 20000 })

describe('saldo disponible y estados pendientes', () => {
  it('separa 100 retenidos y 200 por acreditar de 1000 contables', () => {
    expect(calculateAccountPositions(accounts, [pendingOut, pendingIn]).a).toEqual({
      ledgerBalance: 100000, pendingOutflow: 10000, availableBalance: 90000, pendingInflow: 20000,
    })
    const settled = [{ ...pendingOut, amount: 9000, settlement_status: 'settled' as const }, pendingIn]
    expect(calculateAccountPositions(accounts, settled).a).toEqual({
      ledgerBalance: 91000, pendingOutflow: 0, availableBalance: 91000, pendingInflow: 20000,
    })
    expect(sumExpenses(settled)).toBe(9000)
    expect(sumIncome(settled)).toBe(0)
    const released = [{ ...pendingOut, settlement_status: 'cancelled' as const }, pendingIn]
    expect(calculateAccountPositions(accounts, released).a).toEqual({
      ledgerBalance: 100000, pendingOutflow: 0, availableBalance: 100000, pendingInflow: 20000,
    })
    expect(sumExpenses(released)).toBe(0)
    expect(calculateAccountPositions(accounts, [pendingOut, { ...pendingIn, settlement_status: 'settled' }]).a)
      .toMatchObject({ ledgerBalance: 120000, availableBalance: 110000, pendingInflow: 0 })
  })

  it('retiene 25 sobre 500 y libera o liquida una sola vez', () => {
    const a = [account('a', 50000)]
    const pending = tx({ amount: 2500 })
    expect(calculateAccountPositions(a, [pending]).a.availableBalance).toBe(47500)
    expect(calculateAccountPositions(a, [{ ...pending, settlement_status: 'cancelled' }]).a.availableBalance).toBe(50000)
    expect(calculateAccountPositions(a, [{ ...pending, settlement_status: 'settled' }]).a.availableBalance).toBe(47500)
  })

  it('mantiene reembolsos pendientes fuera del saldo y del gasto neto', () => {
    const parent = tx({ settlement_status: 'settled' })
    const refund = buildRefund({ type: 'income', linked_transaction_id: parent.id, category_id: 'cat',
      amount: 4000, currency: 'USD', account_id: 'a', date, settlement_status: 'pending',
      exchange_rate: 930, market_rate: 1000, eur_rate: 1100 }, [parent], accounts, 'test', { usd: 930, usdt: 1000, eur: 1100 })
    expect(calculateAccountPositions(accounts, [parent, refund]).a).toMatchObject({
      availableBalance: 90000, ledgerBalance: 90000, pendingInflow: 4000,
    })
    expect(sumExpenses([parent, refund])).toBe(10000)
    expect(() => buildRefund({ type: 'income', linked_transaction_id: parent.id, category_id: 'cat',
      amount: 4000, currency: 'USD', account_id: 'a', date }, [{ ...parent, settlement_status: 'pending' }],
      accounts, 'test', { usd: 930, usdt: 1000, eur: 1100 })).toThrow()
  })

  it.each(['completed', 'failed_reverted'] as const)('transita hasta %s y respeta estados terminales', (end) => {
    const { transfer, legs } = buildTransfer({ request_id: 'tr', transit_state: 'initiated',
      from_account_id: 'a', to_account_id: 'b', amount: 100, fee: 5, date }, accounts, 'test', { usd: 930, usdt: 1000, eur: 1100 })
    expect(calculateAccountPositions(accounts, legs).a.availableBalance).toBe(100000)
    const debited = transitionTransfer(transfer, legs, 'debited_in_transit')
    expect(calculateAccountPositions(accounts, debited.legs).a.ledgerBalance).toBe(89500)
    expect(calculateAccountPositions(accounts, debited.legs).b).toMatchObject({ ledgerBalance: 0, availableBalance: 0, pendingInflow: 10000 })
    const final = transitionTransfer(debited.transfer, debited.legs, end)
    const positions = calculateAccountPositions(accounts, final.legs)
    expect(positions.a.availableBalance).toBe(end === 'completed' ? 89500 : 100000)
    expect(positions.b.availableBalance).toBe(end === 'completed' ? 10000 : 0)
    expect(sumIncome(final.legs)).toBe(0)
    expect(sumExpenses(final.legs)).toBe(end === 'completed' ? 500 : 0)
    expect(transitionTransfer(final.transfer, final.legs, end).transfer).toBe(final.transfer)
    expect(() => transitionTransfer(final.transfer, final.legs, 'initiated')).toThrow()
    expect(() => transitionTransfer(transfer, legs, 'completed')).toThrow()
  })
})
