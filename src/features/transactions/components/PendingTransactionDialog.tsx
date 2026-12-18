import { useState } from 'react'
import { useDataStore } from '@/store/dataStore'
import { fromMinor, MONEY_HINT, moneyFieldMinor } from '@/lib/money'
import { calculateAccountPositions } from '@/lib/accounts'
import { formatCurrency } from '@/lib/calculations'
import { usePrivacyStore, useUIStore } from '@/store'
import type { Transaction } from '@/types'
import { useDialogFocus } from './useDialogFocus'

export function PendingTransactionDialog({ transaction, action, onClose }: {
  transaction: Transaction; action: 'settle' | 'release'; onClose: () => void
}) {
  const form = useDialogFocus(onClose)
  const { settleTransaction, releaseTransaction } = useDataStore()
  const { accounts, transactions } = useDataStore()
  const hidden = usePrivacyStore((s) => s.isHidden)
  const showNotice = useUIStore((s) => s.showNotice)
  const [amount, setAmount] = useState(fromMinor(transaction.amount).toFixed(2))
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const account = accounts.find((a) => a.id === transaction.account_id)
  const before = account ? calculateAccountPositions(accounts, transactions)[account.id]?.availableBalance : undefined
  const after = account ? calculateAccountPositions(accounts, transactions.map((t) => t.id === transaction.id
    ? { ...t, amount: action === 'settle' && moneyFieldMinor(amount) > 0 ? moneyFieldMinor(amount) : t.amount,
      settlement_status: action === 'settle' ? 'settled' : 'cancelled' } : t))[account.id]?.availableBalance : undefined
  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (saving) return
    if (action === 'settle' && !moneyFieldMinor(amount)) { setError(MONEY_HINT); return }
    try {
      setSaving(true)
      if (action === 'settle') await settleTransaction(transaction.id, moneyFieldMinor(amount), confirmed)
      else await releaseTransaction(transaction.id)
      showNotice(action === 'settle' ? 'Monto final confirmado' : 'Movimiento anulado')
      onClose()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo actualizar el movimiento') }
    finally { setSaving(false) }
  }
  return <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 sm:items-center sm:p-4">
    <form ref={form} role="dialog" aria-modal="true" aria-label={action === 'settle' ? 'Confirmar monto final' : 'Anular movimiento'}
      onSubmit={submit} className="w-full max-w-md space-y-4 rounded-3xl bg-white p-5 text-ink">
      <h2 className="text-xl font-bold">{action === 'settle' ? 'Confirmar monto final' : 'Anular movimiento'}</h2>
      {action === 'settle' ? <label className="block text-sm font-semibold">Monto final ({transaction.currency})
        <input required type="text" inputMode="decimal" value={amount}
          onChange={(e) => { setAmount(e.target.value); setConfirmed(false); setError('') }} className="mt-1 min-h-12 w-full rounded-xl border p-2" />
      </label> : <p>{transaction.type === 'expense' ? 'No se cobró. Se liberará el dinero retenido.' : 'No se acreditó. La entrada dejará de figurar como pendiente.'}</p>}
      {account && before !== undefined && after !== undefined && <div className="rounded-xl bg-surface-container-low p-3 text-base">
        <p>Disponible en {account.name}</p>
        <p className="font-bold">{formatCurrency(before, account.currency, hidden)} → {formatCurrency(after, account.currency, hidden)}</p>
      </div>}
      {error.includes('exceso') && <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} /> Confirmo el exceso
      </label>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={onClose} className="flex-1 rounded-xl border p-3">Volver</button>
        <button disabled={saving || (error.includes('exceso') && !confirmed)} className="flex-1 rounded-xl bg-secondary-fixed p-3 font-bold">
          {action === 'settle' ? 'Confirmar monto final' : 'Anular movimiento'}
        </button>
      </div>
    </form>
  </div>
}
