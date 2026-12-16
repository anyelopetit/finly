import type { Account, Category, CreateTransactionInput, Transaction } from '@/types'
import { convertMinor, fxForTransaction, type FxSnapshot } from '@/lib/fx'
import { validateTransactionChange } from '@/lib/transactionNature'

export interface RefundInput extends CreateTransactionInput {
  linked_transaction_id: string
  request_id?: string
  confirm_excess?: boolean
}

export interface ExpenseNetBreakdown {
  originalMinor: number
  refundedMinor: number
  netMinor: number
  refundTransactions: Transaction[]
}

export function isRefundableExpense(t: Transaction) {
  return t.type === 'expense' && t.nature === 'consumption' && t.settlement_status === 'settled' && !t.transfer_id
}

export function expenseNetBreakdown(parent: Transaction, transactions: Transaction[], fallback: FxSnapshot): ExpenseNetBreakdown {
  const refunds = transactions.filter((t) => t.nature === 'refund' && t.linked_transaction_id === parent.id)
  const refundedMinor = refunds.filter((t) => t.settlement_status === 'settled').reduce((sum, t) =>
    sum + convertMinor(t.amount, t.currency, parent.currency, fxForTransaction(t, fallback)), 0)
  return { originalMinor: parent.amount, refundedMinor, netMinor: parent.amount - refundedMinor, refundTransactions: refunds }
}

export function validateRefundAmount(refund: Transaction, transactions: Transaction[], fallback: FxSnapshot, confirmed = false) {
  validateTransactionChange(refund, transactions)
  const parent = transactions.find((t) => t.id === refund.linked_transaction_id)!
  const others = transactions.filter((t) => t.id !== refund.id)
  const already = expenseNetBreakdown(parent, others, fallback).refundedMinor
  const amount = convertMinor(refund.amount, refund.currency, parent.currency, fxForTransaction(refund, fallback))
  if (refund.settlement_status !== 'cancelled' && already + amount > parent.amount && !confirmed) {
    throw new Error('El reembolso supera el gasto original. Confirma el exceso para continuar.')
  }
}

export function buildRefund(input: RefundInput, transactions: Transaction[], accounts: Account[], userId: string, fallback: FxSnapshot): Transaction {
  const account = accounts.find((a) => a.id === input.account_id)
  if (!account || account.currency !== input.currency) throw new Error('Selecciona una cuenta receptora en la moneda del reembolso')
  const parent = transactions.find((t) => t.id === input.linked_transaction_id)
  if (!parent || !isRefundableExpense(parent)) throw new Error('El gasto original debe estar liquidado')
  const now = new Date().toISOString()
  const fx = { usd: input.exchange_rate ?? fallback.usd, usdt: input.market_rate ?? fallback.usdt, eur: input.eur_rate ?? fallback.eur }
  if (![fx.usd, fx.usdt, fx.eur].every((v) => typeof v === 'number' && Number.isFinite(v) && v > 0)) throw new Error('Revisa las tasas de cambio')
  const refund: Transaction = {
    id: input.request_id ?? `refund-${crypto.randomUUID()}`, user_id: userId, type: 'income', nature: 'refund',
    settlement_status: input.settlement_status ?? 'settled', linked_transaction_id: parent.id,
    amount: input.amount, currency: input.currency, account_id: account.id, category_id: parent.category_id,
    category: parent.category, description: input.description?.trim() || 'Reembolso', date: input.date,
    exchange_rate: fx.usd, market_rate: fx.usdt, eur_rate: fx.eur,
    exchange_rate_source: input.exchange_rate_source ?? 'MANUAL', exchange_rate_date: input.exchange_rate_date ?? input.date,
    created_at: now, updated_at: now,
  }
  validateRefundAmount(refund, transactions, fallback, input.confirm_excess)
  return refund
}

export type RefundResolution = { kind: 'delete' } | { kind: 'earnings'; categoryId?: string } | { kind: 'reassign'; parentId: string }

export function resolveRefunds(transactions: Transaction[], refundIds: string[], resolution: RefundResolution, fallback: FxSnapshot, confirmed = false, categories: Category[] = []): Transaction[] {
  let result = [...transactions]
  for (const id of refundIds) {
    const refund = result.find((t) => t.id === id && t.nature === 'refund')
    if (!refund) throw new Error('El reembolso no existe')
    if (resolution.kind === 'delete') {
      result = result.filter((t) => t.id !== id)
      continue
    }
    const parent = resolution.kind === 'reassign' ? result.find((t) => t.id === resolution.parentId) : undefined
    if (resolution.kind === 'reassign' && (!parent || !isRefundableExpense(parent) || parent.id === refund.linked_transaction_id)) {
      throw new Error('Selecciona otro gasto liquidado')
    }
    const incomeCategory = resolution.kind === 'earnings'
      ? categories.find((c) => c.group === 'income' && (!resolution.categoryId || c.id === resolution.categoryId)) : undefined
    if (resolution.kind === 'earnings' && !incomeCategory) throw new Error('Selecciona una categoría de ingreso')
    const updated: Transaction = { ...refund, updated_at: new Date().toISOString(),
      nature: parent ? 'refund' : 'earnings', linked_transaction_id: parent?.id ?? null,
      ...(parent ? { category_id: parent.category_id, category: parent.category }
        : incomeCategory ? { category_id: incomeCategory.id, category: incomeCategory } : {}) }
    if (parent) validateRefundAmount(updated, result, fallback, confirmed)
    result = result.map((t) => t.id === id ? updated : t)
  }
  return result
}
