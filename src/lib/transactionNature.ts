import type { Transaction, TransactionNature, TransactionType } from '@/types'

export function defaultNature(type: TransactionType): TransactionNature {
  return type === 'income' ? 'earnings' : 'consumption'
}

export function normalizeTransaction(transaction: Omit<Transaction, 'nature' | 'settlement_status'> & Partial<Pick<Transaction, 'nature' | 'settlement_status'>>): Transaction {
  return {
    ...transaction,
    nature: transaction.nature ?? (transaction.transfer_id ? 'internal_transfer' : defaultNature(transaction.type)),
    settlement_status: transaction.settlement_status ?? 'settled',
  }
}

export function validateTransactionChange(transaction: Transaction, transactions: Transaction[], previous?: Transaction) {
  if (!Number.isSafeInteger(transaction.amount) || transaction.amount <= 0) throw new Error('El monto debe ser un entero positivo en unidades menores')
  if (previous && previous.settlement_status !== transaction.settlement_status &&
    !(previous.settlement_status === 'pending' && ['settled', 'cancelled'].includes(transaction.settlement_status))) {
    throw new Error('El cambio de estado de liquidación no está permitido')
  }
  if (transaction.nature === 'refund') {
    const parent = transactions.find((t) => t.id === transaction.linked_transaction_id)
    if (transaction.type !== 'income' || !parent || parent.id === transaction.id ||
      parent.type !== 'expense' || normalizeTransaction(parent).nature !== 'consumption' ||
      normalizeTransaction(parent).settlement_status !== 'settled' || parent.transfer_id) {
      throw new Error('El reembolso requiere un gasto original válido')
    }
  }
  if (transactions.some((t) => t.id !== transaction.id && t.nature === 'refund' && t.linked_transaction_id === transaction.id) &&
    (transaction.type !== 'expense' || transaction.nature !== 'consumption' || transaction.settlement_status !== 'settled')) {
    throw new Error('Reasigna los reembolsos antes de cambiar el gasto original')
  }
}
