import { describe, expect, it } from 'vitest'
import { calculateAccountPositions } from '@/lib/accounts'
import { sumExpenses, sumIncome } from '@/lib/calculations'
import type { Account, Transaction } from '@/types'

const account = (id: string, balance: number): Account => ({
  id, user_id: 'test', name: id, provider: 'Efectivo', type: 'cash', currency: 'USD',
  initial_balance: balance, color: '#000000', icon: 'Wallet',
  created_at: '2026-01-01', updated_at: '2026-01-01',
})
const movement = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: 'tx', user_id: 'test', type: 'expense', nature: 'consumption',
  settlement_status: 'settled', amount: 10000, currency: 'USD', account_id: 'a',
  category_id: 'cat', description: null, date: '2026-01-10',
  created_at: '2026-01-10', updated_at: '2026-01-10', ...overrides,
})
const income = (nature: Transaction['nature'], extra: Partial<Transaction> = {}) =>
  movement({ type: 'income', nature, ...extra })
const transfer = [
  movement({ nature: 'internal_transfer', transfer_direction: 'out', transfer_id: 'tr' }),
  income('internal_transfer', { id: 'in', account_id: 'b', transfer_direction: 'in', transfer_id: 'tr' }),
]
const accounts = [account('a', 50000), account('b', 0)]

// Disponible, contable, ingreso real, gasto neto y saldo del destino.
const cases: [string, Transaction[], number, number, number, number, number][] = [
  ['gasto confirmado', [movement()], 40000, 40000, 0, 10000, 0],
  ['ingreso confirmado', [income('earnings')], 60000, 60000, 10000, 0, 0],
  ['gasto pendiente', [movement({ settlement_status: 'pending' })], 40000, 50000, 0, 0, 0],
  ['ingreso pendiente', [income('earnings', { settlement_status: 'pending' })], 50000, 50000, 0, 0, 0],
  ['liberar retención', [movement({ settlement_status: 'cancelled' })], 50000, 50000, 0, 0, 0],
  ['liquidar retención', [movement({ amount: 12000 })], 38000, 38000, 0, 12000, 0],
  ['transferencia interna', transfer, 40000, 40000, 0, 0, 10000],
  ['comisión incluida en débito', [
    { ...transfer[0], amount: 10500, transfer_fee_minor: 500 }, transfer[1],
  ], 39500, 39500, 0, 500, 10000],
  ['reembolso', [income('refund', { linked_transaction_id: 'original' })], 60000, 60000, 0, -10000, 0],
  ['entregar préstamo', [movement({ nature: 'receivable_principal' })], 40000, 40000, 0, 0, 0],
  ['recuperar capital', [income('receivable_principal')], 60000, 60000, 0, 0, 0],
  ['cobrar rendimiento', [income('earnings')], 60000, 60000, 10000, 0, 0],
  ['recibir préstamo', [income('payable_principal')], 60000, 60000, 0, 0, 0],
  ['pagar capital', [movement({ nature: 'payable_principal' })], 40000, 40000, 0, 0, 0],
  ['pagar intereses', [movement({ nature: 'interest_cost' })], 40000, 40000, 0, 10000, 0],
  ['declarar incobrable', [movement({ nature: 'write_off' })], 50000, 50000, 0, 0, 0],
  ['asignar reserva virtual', [], 50000, 50000, 0, 0, 0],
  ['recategorizar movimiento', [movement({ category_id: 'otra' })], 40000, 40000, 0, 10000, 0],
]

describe('matriz de impacto financiero', () => {
  it.each(cases)('%s', (_name, transactions, available, ledger, earnings, expenses, destination) => {
    const positions = calculateAccountPositions(accounts, transactions)
    expect(positions.a.availableBalance).toBe(available)
    expect(positions.a.ledgerBalance).toBe(ledger)
    expect(positions.b.ledgerBalance).toBe(destination)
    expect(sumIncome(transactions)).toBe(earnings)
    expect(sumExpenses(transactions)).toBe(expenses)
  })

  it('libera o liquida una retención sin duplicar el débito', () => {
    const pending = movement({ settlement_status: 'pending', amount: 2500 })
    expect(calculateAccountPositions(accounts, [pending]).a).toEqual({
      availableBalance: 47500, ledgerBalance: 50000, pendingOutflow: 2500, pendingInflow: 0,
    })
    expect(calculateAccountPositions(accounts, [{ ...pending, settlement_status: 'cancelled' }]).a.availableBalance).toBe(50000)
    const settled: Transaction = { ...pending, settlement_status: 'settled', amount: 3000 }
    expect(calculateAccountPositions(accounts, [settled]).a.availableBalance).toBe(47000)
    expect(sumExpenses([settled])).toBe(3000)
    expect(calculateAccountPositions(accounts, []).a.availableBalance).toBe(50000)
  })
})
