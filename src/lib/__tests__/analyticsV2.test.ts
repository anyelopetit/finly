import { describe, expect, it } from 'vitest'
import { getAnalyticsFinancials, getCategoryBreakdown, getOtherMoneyMovements } from '@/lib/calculations'
import { calculateAccountPositions } from '@/lib/accounts'
import { convertMinor } from '@/lib/fx'
import { financialFixture, fixtureFx } from './financialFixture'

describe('Análisis v2', () => {
  it('separa ingresos, gastos netos y dinero movido en el libro mixto', () => {
    const book = financialFixture()
    const totals = getAnalyticsFinancials(book.transactions, 'USD', fixtureFx)
    expect(totals).toMatchObject({ total_income: 100500, total_expenses: 30500, balance: 70000 })
    expect(getOtherMoneyMovements(book.transactions, book.obligationEvents!, 'USD', fixtureFx, book.transfers))
      .toEqual({ internalTransfers: 10000, refunds: 10000, principalIn: 8500, principalOut: 2000, writeOffs: 1000 })
    const jan = book.transactions.filter((t) => t.date.startsWith('2026-01'))
    const feb = book.transactions.filter((t) => t.date.startsWith('2026-02'))
    expect(getAnalyticsFinancials(jan, 'USD', fixtureFx)).toMatchObject({ total_income: 100500, total_expenses: 40500, balance: 60000 })
    expect(getAnalyticsFinancials(feb, 'USD', fixtureFx)).toMatchObject({ total_income: 0, total_expenses: -10000, balance: 10000 })
    expect(getCategoryBreakdown(feb, book.categories, 'USD', fixtureFx)[0].total).toBe(-10000)
    expect(getCategoryBreakdown(jan, book.categories, 'USD', fixtureFx).reduce((n, c) => n + c.total, 0)).toBe(40500)
  })

  it('refleja cambios y reversiones sin sumar pendientes ni duplicar capital', () => {
    const book = financialFixture()
    const changed = book.transactions.filter((t) => t.id !== 'refund').map((t) =>
      t.id === 'salary' ? { ...t, amount: 120000 } : t)
    expect(getAnalyticsFinancials(changed, 'USD', fixtureFx)).toMatchObject({ total_income: 120500, total_expenses: 40500 })
    expect(getOtherMoneyMovements(changed, [], 'USD', fixtureFx, book.transfers)).toMatchObject({ refunds: 0, writeOffs: 0 })
  })

  it('usa tasas históricas para informes y tasas vigentes para el disponible con EUR', () => {
    const book = financialFixture()
    const positions = calculateAccountPositions(book.accounts, book.transactions)
    const available = book.accounts.reduce((n, a) => n + convertMinor(positions[a.id].availableBalance, a.currency, 'USD', fixtureFx), 0)
    const ledger = book.accounts.reduce((n, a) => n + convertMinor(positions[a.id].ledgerBalance, a.currency, 'USD', fixtureFx), 0)
    expect(ledger - available).toBe(2500)
    const euro = { ...book.transactions[0], id: 'eur', currency: 'EUR' as const, amount: 10000 }
    expect(getAnalyticsFinancials([euro], 'USD', { ...fixtureFx, eur: 2000 }).total_income)
      .toBe(convertMinor(10000, 'EUR', 'USD', fixtureFx))
    expect(getAnalyticsFinancials([{ ...book.transactions[1], amount: 200000 }], 'USD', fixtureFx).savings_rate).toBe(0)
    expect(getAnalyticsFinancials([{ ...book.transactions[0], amount: 10000 }, { ...book.transactions[1], amount: 20000 }], 'USD', fixtureFx).savings_rate).toBe(-100)
  })
})
