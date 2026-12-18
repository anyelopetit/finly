import { useParams, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { useTransactions } from '../hooks/useTransactions'
import { ReceiptCard } from '../components/ReceiptCard'
import { TransferDetail } from '../components/TransferDetail'
import { RefundResolutionDialog } from '../components/RefundResolutionDialog'
import { EditExpenseDialog } from '../components/EditExpenseDialog'
import { ExpenseNetBreakdown } from '../components/ExpenseNetBreakdown'
import { PendingTransactionDialog } from '../components/PendingTransactionDialog'
import { useUIStore, usePrivacyStore } from '@/store'
import { ConfirmActionDialog } from '@/components/common/ConfirmActionDialog'
import { calculateAccountPositions } from '@/lib/accounts'
import { formatCurrency } from '@/lib/calculations'
import { isRefundableExpense } from '@/lib/refunds'
import { useDataStore } from '@/store/dataStore'
import { Button } from '@/components/ui/Button'
import { ArrowLeft, Trash2, Receipt } from 'lucide-react'

export default function TransactionDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { transactions, deleteTransaction } = useTransactions()
  const transfers = useDataStore((state) => state.transfers)
  const accounts = useDataStore((state) => state.accounts)
  const hidden = usePrivacyStore((state) => state.isHidden)
  const showNotice = useUIStore((state) => state.showNotice)
  const [dialog, setDialog] = useState<'resolve' | 'edit' | 'settle' | 'release' | 'delete' | null>(null)
  const openRefund = useUIStore((s) => s.openRefund)

  const transaction = transactions.find((t) => t.id === id)

  if (!transaction) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
        <Receipt className="w-12 h-12 text-on-surface-variant" />
        <h2 className="text-headline-sm font-bold text-on-surface">Movimiento no encontrado</h2>
        <Button onClick={() => navigate('/movimientos')} variant="primary">
          Volver a movimientos
        </Button>
      </div>
    )
  }

  const linkedRefunds = transactions.filter((t) => t.nature === 'refund' && t.linked_transaction_id === transaction.id)
  const handleDelete = () => {
    if (linkedRefunds.length) { setDialog('resolve'); return }
    setDialog('delete')
  }
  const account = accounts.find((a) => a.id === transaction.account_id)
  const afterDelete = account ? calculateAccountPositions(accounts, transactions.filter((t) => t.id !== transaction.id))[account.id]?.availableBalance : undefined

  const transfer = transfers.find((t) => t.id === transaction.transfer_id)

  return (
    <div className="flex flex-col w-full max-w-md mx-auto pb-8 space-y-6 pt-2">
      {/* Top back button */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate(-1)}
          className="w-10 h-10 rounded-full bg-surface-container-lowest flex items-center justify-center text-on-surface hover:bg-surface-container active:scale-95 transition-all shadow-sm cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-label-lg font-bold text-on-surface">Detalle de Movimiento</h1>
        <div className="w-10" />
      </div>

      {/* Main Receipt Card with layoutId */}
      {transfer ? <TransferDetail key={transfer.id} transfer={transfer} /> : <ReceiptCard transaction={transaction} />}

      {!transfer && transaction.settlement_status === 'pending' && transaction.type === 'expense' &&
        <p>Este monto ya se descontó de lo disponible. ¿Cuánto te cobraron al final?</p>}
      {!transfer && transaction.settlement_status === 'pending' && <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => setDialog('settle')}>Confirmar monto final</Button>
        <Button variant="outline" onClick={() => setDialog('release')}>{transaction.type === 'expense' ? 'Anular (no se cobró)' : 'Anular (no se acreditó)'}</Button>
      </div>}
      {(dialog === 'settle' || dialog === 'release') && <PendingTransactionDialog transaction={transaction}
        action={dialog} onClose={() => setDialog(null)} />}
      {isRefundableExpense(transaction) && <ExpenseNetBreakdown transaction={transaction} />}
      {dialog === 'edit' && <EditExpenseDialog id={transaction.id} onClose={() => setDialog(null)} />}
      {dialog === 'delete' && <ConfirmActionDialog title="Eliminar movimiento" confirmLabel="Eliminar movimiento"
        description={account && afterDelete !== undefined ? `El movimiento se eliminará. El disponible de ${account.name} quedará en ${formatCurrency(afterDelete, account.currency, hidden)}.` : 'El movimiento se eliminará del libro.'}
        onClose={() => setDialog(null)} onConfirm={async () => {
          await deleteTransaction(transaction.id)
          showNotice('Movimiento eliminado')
          navigate('/movimientos')
        }} />}
      {dialog === 'resolve' && <RefundResolutionDialog transactionId={transaction.id} deletingParent={linkedRefunds.length > 0}
        onClose={() => setDialog(null)} onDone={() => { setDialog(null); if (linkedRefunds.length) navigate('/movimientos') }} />}
      {/* Actions */}
      {!transfer && <div className="space-y-3">
        <details className="rounded-2xl bg-white p-3">
          <summary className="min-h-12 cursor-pointer py-3 font-semibold text-primary">Opciones del movimiento</summary>
      {!transfer && isRefundableExpense(transaction) && <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => openRefund({ parentId: transaction.id })}>Me devolvieron dinero</Button>
        <Button variant="outline" onClick={() => setDialog('edit')}>Editar gasto</Button>
      </div>}
      {transaction.nature === 'refund' && <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => openRefund({ refundId: transaction.id })}>Editar reembolso</Button>
        <Button variant="outline" onClick={() => setDialog('resolve')}>Desvincular</Button>
      </div>}
          <div className="mt-4 border-t pt-3">
        <Button
          variant="outline"
          fullWidth
          onClick={handleDelete}
          className="text-error border-error/20 hover:bg-error-container/20"
        >
          <Trash2 className="w-4.5 h-4.5 mr-1" />
          Eliminar
        </Button>
          </div>
        </details>
        <Button
          variant="secondary"
          fullWidth
          onClick={() => navigate('/movimientos')}
          className="font-bold shadow-fab"
        >
          Volver a movimientos
        </Button>
      </div>}
    </div>
  )
}
