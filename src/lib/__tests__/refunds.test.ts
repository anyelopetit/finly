import { describe, expect, it } from 'vitest'
import { buildRefund, expenseNetBreakdown, resolveRefunds, validateRefundAmount } from '@/lib/refunds'
import { getCategoryBreakdown, getMonthlyFinancials, sumExpenses, sumIncome } from '@/lib/calculations'
import { calculateAccountPositions } from '@/lib/accounts'
import type { Account, Category, Transaction } from '@/types'

const stamp = '2026-11-12T12:00:00Z'
const fx = { usd: 930, usdt: 1066.89, eur: 1000 }
const account = (id: string, currency: Account['currency']): Account => ({
  id, currency, user_id: 'test', name: id, provider: id, type: 'cash', initial_balance: 50000000,
  color: '#000000', icon: 'Wallet', created_at: stamp, updated_at: stamp,
})
const accounts = [account('usd', 'USD'), account('ves', 'VES')]
const parent: Transaction = {
  id: 'expense', user_id: 'test', type: 'expense', nature: 'consumption', settlement_status: 'settled',
  amount: 10000, currency: 'USD', account_id: 'usd', category_id: 'food', description: 'Compra',
  date: '2026-11-12', exchange_rate: 900, market_rate: 1000, eur_rate: 950, created_at: stamp, updated_at: stamp,
}
const input = {
  type: 'income' as const, linked_transaction_id: parent.id, category_id: 'food', amount: 4000,
  currency: 'USD' as const, account_id: 'usd', date: '2026-12-02', request_id: 'refund',
  exchange_rate: 930, market_rate: 1066.89, eur_rate: 1000,
}
const category = { id: 'food', name: 'Comida' } as Category
const incomeCategory = { id: 'income', name: 'Ingreso', group: 'income' } as Category

describe('reembolsos vinculados', () => {
  it('reconoce el parcial en diciembre y conserva noviembre y el neto acumulado', () => {
    const refund = buildRefund(input, [parent], accounts, 'test', fx)
    const transactions = [parent, refund]
    expect(sumIncome(transactions)).toBe(0)
    expect(sumExpenses(transactions)).toBe(6000)
    expect(getMonthlyFinancials(transactions, 2026, 11, 'USD', fx).total_expenses).toBe(10000)
    expect(getMonthlyFinancials(transactions, 2026, 12, 'USD', fx).total_expenses).toBe(-4000)
    expect(expenseNetBreakdown(parent, transactions, fx)).toMatchObject({ originalMinor: 10000, refundedMinor: 4000, netMinor: 6000 })
    expect(calculateAccountPositions(accounts, transactions).usd.ledgerBalance).toBe(49994000)
    const total = buildRefund({ ...input, amount: 10000 }, [parent], accounts, 'test', fx)
    expect(expenseNetBreakdown(parent, [parent, total], fx).netMinor).toBe(0)
  })

  it('convierte VES a USD con la tasa del reembolso y conserva su categoría', () => {
    const refund = buildRefund({ ...input, currency: 'VES', account_id: 'ves', amount: 3720000 }, [parent], accounts, 'test', fx)
    expect(expenseNetBreakdown(parent, [parent, refund], { ...fx, usd: 1500 }).netMinor).toBe(6000)
    expect(getMonthlyFinancials([parent, refund], 2026, 12, 'USD', { ...fx, usd: 1500 }).total_expenses).toBe(-4000)
    expect(getCategoryBreakdown([parent, refund], [category], 'USD', fx)[0].total).toBe(6000)
    expect(calculateAccountPositions(accounts, [parent, refund]).ves.ledgerBalance).toBe(53720000)
  })

  it.each(['pending', 'cancelled'] as const)('rechaza padre %s', (settlement_status) => {
    expect(() => buildRefund(input, [{ ...parent, settlement_status }], accounts, 'test', fx)).toThrow('liquidado')
  })

  it('un reembolso pendiente no afecta saldo ni gasto hasta liquidarse', () => {
    const refund = buildRefund({ ...input, settlement_status: 'pending' }, [parent], accounts, 'test', fx)
    expect(sumExpenses([parent, refund])).toBe(10000)
    expect(calculateAccountPositions(accounts, [parent, refund]).usd.availableBalance).toBe(49990000)
    expect(expenseNetBreakdown(parent, [parent, refund], fx).refundedMinor).toBe(0)
    expect(sumExpenses([parent, { ...refund, settlement_status: 'settled' }])).toBe(6000)
  })

  it('exige confirmación por exceso acumulado y excluye el movimiento editado', () => {
    const refund = buildRefund(input, [parent], accounts, 'test', fx)
    expect(() => buildRefund({ ...input, request_id: 'other', amount: 7000 }, [parent, refund], accounts, 'test', fx)).toThrow('supera')
    expect(() => buildRefund({ ...input, request_id: 'other', amount: 7000, confirm_excess: true }, [parent, refund], accounts, 'test', fx)).not.toThrow()
    expect(() => validateRefundAmount(refund, [parent, refund], fx)).not.toThrow()
  })

  it('reasigna o convierte explícitamente y permite revertir el efecto del gasto', () => {
    const refund = buildRefund(input, [parent], accounts, 'test', fx)
    const other = { ...parent, id: 'other', category_id: 'other-cat' }
    const reassigned = resolveRefunds([parent, other, refund], [refund.id], { kind: 'reassign', parentId: other.id }, fx)
    expect(reassigned.find((t) => t.id === refund.id)).toMatchObject({ linked_transaction_id: 'other', category_id: 'other-cat' })
    expect(expenseNetBreakdown(parent, reassigned, fx).netMinor).toBe(10000)
    const earnings = resolveRefunds([parent, refund], [refund.id], { kind: 'earnings' }, fx, false, [incomeCategory])
    expect(sumIncome(earnings)).toBe(4000)
    expect(sumExpenses(earnings)).toBe(10000)
    expect(() => resolveRefunds([parent, refund], [refund.id], { kind: 'reassign', parentId: parent.id }, fx)).toThrow()
  })
})
