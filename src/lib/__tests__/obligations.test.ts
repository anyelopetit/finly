import { describe, expect, it } from 'vitest'
import { applyObligationPayment, createObligationRecord, obligationPosition, projectObligationBook,
  splitInstallments, validateObligationBook, writeOffEvents } from '@/lib/obligations'
import { calculateAccountPositions } from '@/lib/accounts'
import { sumExpenses, sumIncome } from '@/lib/calculations'
import type { Account, CreateObligationInput, ObligationEvent } from '@/types'

const fx: ObligationEvent['fx'] = { usd: 100, usdt: 110, eur: 120 }
const date = '2026-12-16'
const account = (currency: Account['currency']): Account => ({ id: currency, user_id: 'u', name: currency,
  provider: '', type: 'cash', currency, initial_balance: 100000, color: '', icon: '', created_at: date, updated_at: date })
const input: CreateObligationInput = { requestId: 'test', kind: 'payable', counterparty: 'Compra',
  currency: 'USD', principalMinor: 8000, expectedTotalMinor: 8000,
  installments: splitInstallments(8000, 3).map((amountMinor) => ({ amountMinor, dueDate: date })) }

describe('obligaciones financieras', () => {
  it('distribuye el residuo en la última cuota y no crea dinero al declarar o vencer', () => {
    expect(splitInstallments(8000, 3)).toEqual([2667, 2667, 2666])
    expect(() => splitInstallments(1, 3)).toThrow()
    const obligation = createObligationRecord(input, 'u')
    const p = obligationPosition(obligation, [], '2027-01-01')
    expect(p.remainingMinor).toBe(8000)
    expect(p.installments[0].status).toBe('overdue')
    expect(calculateAccountPositions([account('USD')], []).USD.ledgerBalance).toBe(100000)
  })

  it('abona capital una sola vez sin duplicar consumo y congela la conversión', () => {
    const obligation = createObligationRecord(input, 'u')
    const payment = applyObligationPayment(obligation, [], { requestId: 'p', obligationId: obligation.id,
      installmentId: obligation.installments[0].id, amountMinor: 100000, accountId: 'VES', date, fx }, account('VES'), [], 'u')
    expect(payment.events[0]).toMatchObject({ amountMinor: 1000, type: 'payment', fx })
    expect(obligationPosition(obligation, payment.events).installments[0].remainingMinor).toBe(1667)
    expect(obligationPosition(obligation, payment.events).remainingMinor).toBe(7000)
    expect(calculateAccountPositions([account('VES')], payment.transactions).VES)
      .toMatchObject({ ledgerBalance: 0, availableBalance: 0 })
    expect(sumExpenses(payment.transactions)).toBe(0)
    expect(sumIncome(payment.transactions)).toBe(0)
    expect(() => validateObligationBook([obligation], payment.events, payment.transactions)).not.toThrow()
    expect(() => applyObligationPayment(obligation, payment.events, { requestId: 'bad', obligationId: obligation.id,
      installmentId: obligation.installments[0].id, amountMinor: 3000, accountId: 'USD', date, fx }, account('USD'), [], 'u')).toThrow()
  })

  it('cobra capital primero, reconoce interés realizado y declara incobrable sin liquidez', () => {
    const o = createObligationRecord({ ...input, kind: 'receivable', principalMinor: 8500, expectedTotalMinor: 10000,
      installments: [{ amountMinor: 10000, dueDate: null }] }, 'u')
    const pay = (requestId: string, amountMinor: number, events: ObligationEvent[]) => applyObligationPayment(o, events,
      { requestId, obligationId: o.id, installmentId: o.installments[0].id, amountMinor, accountId: 'USD', date, fx }, account('USD'), [], 'u')
    const first = pay('one', 5000, [])
    const second = pay('two', 4000, first.events)
    expect(sumIncome([...first.transactions, ...second.transactions])).toBe(500)
    expect(second.events.map((e) => [e.type, e.amountMinor])).toEqual([['collection', 3500], ['interest', 500]])
    const events = [...first.events, ...second.events]
    const loss = writeOffEvents(o, events, 'loss', date, fx)
    expect(loss[0]).toMatchObject({ type: 'write_off', amountMinor: 1000, transactionId: null })
    expect(obligationPosition(o, [...events, ...loss]).remainingMinor).toBe(0)
    expect(sumExpenses([...first.transactions, ...second.transactions])).toBe(0)
    expect(calculateAccountPositions([account('USD')], [...first.transactions, ...second.transactions]).USD.ledgerBalance).toBe(109000)
    expect(() => validateObligationBook([o], [...events, ...loss], [...first.transactions, ...second.transactions])).not.toThrow()
  })

  it('separa capital e interés cuando la conversión redondea el capital al abono completo', () => {
    const o = createObligationRecord({ ...input, principalMinor: 3, expectedTotalMinor: 4,
      installments: [{ amountMinor: 4, dueDate: null }] }, 'u')
    const payment = applyObligationPayment(o, [], { requestId: 'mixed', obligationId: o.id,
      installmentId: o.installments[0].id, amountMinor: 2, accountId: 'VES', date,
      fx: { usd: 0.5, usdt: 1, eur: 1 } }, account('VES'), [], 'u')
    expect(payment.events.map((e) => e.amountMinor)).toEqual([3, 1])
    expect(payment.transactions.map((t) => t.amount)).toEqual([1, 1])
    expect(() => validateObligationBook([o], payment.events, payment.transactions)).not.toThrow()
  })

  it('conserva deudas anteriores sin duplicar pagos ni crear movimientos', () => {
    const debt = { id: 'd', user_id: 'u', name: 'Préstamo', initial_amount: 10000, currency: 'USD' as const,
      creditor: null, due_date: null, created_at: date, updated_at: date,
      payments: [{ id: 'p', debt_id: 'd', user_id: 'u', amount: 3000, currency: 'USD' as const, date, created_at: date, note: null }] }
    const book = projectObligationBook([], [], [debt])
    const again = projectObligationBook(book.obligations, book.events, [debt])
    expect(again.obligations).toHaveLength(1)
    expect(again.events).toHaveLength(1)
    expect(obligationPosition(again.obligations[0], again.events).remainingMinor).toBe(7000)
    expect(() => validateObligationBook(again.obligations, again.events, [])).not.toThrow()
  })
})
