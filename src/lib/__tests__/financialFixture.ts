import type { Account, Category, Transaction } from '@/types'
import { createEmptyWorkspace } from '@/lib/emptyData'
import { buildTransfer } from '@/lib/transfers'
import { buildRefund } from '@/lib/refunds'
import { applyObligationPayment, createObligationRecord, writeOffEvents } from '@/lib/obligations'

export const fixtureFx = { usd: 930, usdt: 1066.89, eur: 1100 }
export const fixtureDate = '2026-01-12'
const stamp = fixtureDate + 'T12:00:00Z'

export function financialFixture() {
  const accounts: Account[] = (['USD', 'VES', 'EUR'] as const).map((currency) => ({
    id: currency, user_id: 'test', name: currency, provider: 'Prueba', type: 'cash', currency,
    initial_balance: 100000, color: '#000000', icon: 'Wallet', created_at: stamp, updated_at: stamp,
  }))
  const categories: Category[] = [
    { id: 'food', name: 'Alimentación', group: 'expense', user_id: null, icon: 'Tag', color: '#000000', created_at: stamp },
    { id: 'salary', name: 'Salario', group: 'income', user_id: null, icon: 'Tag', color: '#000000', created_at: stamp },
    { id: 'debt', name: 'Deudas', group: 'expense', user_id: null, icon: 'Tag', color: '#000000', created_at: stamp },
  ]
  const tx = (id: string, type: Transaction['type'], amount: number, category_id: string): Transaction => ({
    id, user_id: 'test', type, nature: type === 'income' ? 'earnings' : 'consumption',
    settlement_status: 'settled', amount, currency: 'USD', account_id: 'USD', category_id,
    description: id, date: fixtureDate, exchange_rate: fixtureFx.usd, market_rate: fixtureFx.usdt,
    eur_rate: fixtureFx.eur, created_at: stamp, updated_at: stamp,
  })
  const expense = tx('expense', 'expense', 40000, 'food')
  const refund = buildRefund({ type: 'income', linked_transaction_id: expense.id, amount: 10000, currency: 'USD',
    account_id: 'USD', category_id: 'food', date: '2026-02-12', request_id: 'refund',
    exchange_rate: fixtureFx.usd, market_rate: fixtureFx.usdt, eur_rate: fixtureFx.eur },
  [expense], accounts, 'test', fixtureFx)
  const transfer = buildTransfer({ request_id: 'transfer', from_account_id: 'USD', to_account_id: 'VES',
    amount: 93000, fee: 5, source_total: 105, date: fixtureDate, exchange_rate: fixtureFx.usd,
    market_rate: fixtureFx.usdt, eur_rate: fixtureFx.eur }, accounts, 'test', fixtureFx)
  const makeObligation = (requestId: string, kind: 'payable' | 'receivable', principalMinor: number, expectedTotalMinor: number) =>
    createObligationRecord({ requestId, kind, counterparty: requestId, currency: 'USD', principalMinor, expectedTotalMinor,
      installments: [{ amountMinor: expectedTotalMinor, dueDate: null }] }, 'test', stamp)
  const payable = makeObligation('payable', 'payable', 2000, 2000)
  const receivable = makeObligation('receivable', 'receivable', 8500, 10000)
  const pay = applyObligationPayment(payable, [], { requestId: 'pay', obligationId: payable.id,
    installmentId: payable.installments[0].id, amountMinor: 2000, accountId: 'USD', date: fixtureDate, fx: fixtureFx }, accounts[0], categories, 'test')
  const collect = applyObligationPayment(receivable, [], { requestId: 'collect', obligationId: receivable.id,
    installmentId: receivable.installments[0].id, amountMinor: 9000, accountId: 'USD', date: fixtureDate, fx: fixtureFx }, accounts[0], categories, 'test')
  const losses = writeOffEvents(receivable, collect.events, 'loss', fixtureDate, fixtureFx)
  return { ...createEmptyWorkspace(), accounts, categories, transfers: [transfer.transfer],
    transactions: [tx('salary', 'income', 100000, 'salary'), expense, refund,
      { ...tx('hold', 'expense', 2500, 'food'), settlement_status: 'pending' as const },
      ...transfer.legs, ...pay.transactions, ...collect.transactions],
    obligations: [payable, receivable], obligationEvents: [...pay.events, ...collect.events, ...losses],
    rateHistory: [{ id: 'rate', source: 'BCV' as const, currency: 'USD' as const, price: 930,
      effective_date: fixtureDate, fetched_at: stamp }], moneyUnit: 'minor' as const }
}
