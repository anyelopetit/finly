import { useState } from 'react'
import { useDataStore } from '@/store/dataStore'
import { fromMinor, toMinor } from '@/lib/money'
import type { Transaction } from '@/types'
import { useDialogFocus } from './useDialogFocus'

export function PendingTransactionDialog({ transaction, action, onClose }: {
  transaction: Transaction; action: 'settle' | 'release'; onClose: () => void
}) {
  const form = useDialogFocus(onClose)
  const { settleTransaction, releaseTransaction } = useDataStore()
  const [amount, setAmount] = useState(fromMinor(transaction.amount).toFixed(2))
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (saving) return
    try {
      setSaving(true)
      if (action === 'settle') await settleTransaction(transaction.id, toMinor(Number(amount)), confirmed)
      else await releaseTransaction(transaction.id)
      onClose()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo actualizar el movimiento') }
    finally { setSaving(false) }
  }
  return <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 sm:items-center sm:p-4">
    <form ref={form} role="dialog" aria-modal="true" aria-label={action === 'settle' ? 'Liquidar movimiento' : 'Liberar movimiento'}
      onSubmit={submit} className="w-full max-w-md space-y-4 rounded-3xl bg-white p-5 text-ink">
      <h2 className="text-xl font-bold">{action === 'settle' ? 'Liquidar movimiento' : 'Liberar movimiento'}</h2>
      {action === 'settle' ? <label className="block text-sm font-semibold">Monto final ({transaction.currency})
        <input required type="number" min="0.01" step="0.01" value={amount}
          onChange={(e) => { setAmount(e.target.value); setConfirmed(false); setError('') }} className="mt-1 w-full rounded-xl border p-2" />
      </label> : <p>El movimiento quedará cancelado y dejará de afectar el saldo.</p>}
      {error.includes('exceso') && <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} /> Confirmo el exceso
      </label>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={onClose} className="flex-1 rounded-xl border p-3">Volver</button>
        <button disabled={saving || (error.includes('exceso') && !confirmed)} className="flex-1 rounded-xl bg-secondary-fixed p-3 font-bold">
          {action === 'settle' ? 'Confirmar liquidación' : 'Confirmar liberación'}
        </button>
      </div>
    </form>
  </div>
}
