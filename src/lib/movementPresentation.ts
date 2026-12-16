import type { Transaction } from '@/types'

export type MovementFilter = 'all' | 'expense' | 'income' | 'transfer'

export function matchesMovementFilter(transaction: Transaction, filter: MovementFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'transfer') return transaction.nature === 'internal_transfer'
  if (filter === 'expense') return transaction.nature === 'consumption' || transaction.nature === 'interest_cost'
  return transaction.nature === 'earnings'
}

export function movementLabel(transaction: Transaction): string | null {
  if (transaction.settlement_status === 'cancelled') return 'Cancelado'
  if (transaction.settlement_status === 'pending') return 'Pendiente'
  switch (transaction.nature) {
    case 'internal_transfer': return 'Transferencia'
    case 'refund': return 'Reembolso'
    case 'receivable_principal': return 'Capital de cobro'
    case 'payable_principal': return 'Capital de deuda'
    case 'interest_cost': return 'Intereses'
    case 'write_off': return 'Incobrable'
    default: return null
  }
}
