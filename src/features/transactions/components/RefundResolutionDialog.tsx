import { useDialogFocus } from './useDialogFocus'
import { useState } from 'react'
import { useDataStore } from '@/store/dataStore'
import { isRefundableExpense, type RefundResolution } from '@/lib/refunds'
import { formatCurrency } from '@/lib/calculations'
import { usePrivacyStore, useUIStore } from '@/store'
import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'

export function RefundResolutionDialog({ transactionId, deletingParent, onClose, onDone }: {
  transactionId: string; deletingParent: boolean; onClose: () => void; onDone: () => void
}) {
  const form = useDialogFocus(onClose)
  const { transactions, categories, resolveRefund, deleteExpenseWithRefunds } = useDataStore()
  const hidden = usePrivacyStore((s) => s.isHidden)
  const showNotice = useUIStore((s) => s.showNotice)
  const transaction = transactions.find((t) => t.id === transactionId)
  const [kind, setKind] = useState<'delete' | 'earnings' | 'reassign'>(deletingParent ? 'delete' : 'reassign')
  const [parentId, setParentId] = useState('')
  const [categoryId, setCategoryId] = useState(categories.find((c) => c.group === 'income')?.id ?? '')
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const originalId = deletingParent ? transactionId : transaction?.linked_transaction_id
  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (saving) return
    const resolution: RefundResolution = kind === 'reassign' ? { kind, parentId } : kind === 'earnings' ? { kind, categoryId } : { kind }
    try {
      setSaving(true)
      if (deletingParent) await deleteExpenseWithRefunds(transactionId, resolution, confirmed)
      else await resolveRefund(transactionId, resolution, confirmed)
      showNotice('Reembolsos actualizados')
      onDone()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo completar la operación') }
    finally { setSaving(false) }
  }
  return <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 sm:items-center sm:p-4">
    <form ref={form} role="dialog" aria-modal="true" aria-label="Resolver reembolsos" onSubmit={submit}
      className="w-full max-w-md space-y-4 rounded-3xl bg-white p-5 text-ink">
      <h2 className="text-xl font-bold">{deletingParent ? 'Eliminar gasto con reembolsos' : 'Desvincular reembolso'}</h2>
      <p className="text-sm">{deletingParent ? 'Elige qué hacer con todos los reembolsos vinculados.' : 'Elige un nuevo gasto o convierte el movimiento en ingreso.'}</p>
      <label className="block text-sm font-semibold">Acción
        <select value={kind} onChange={(e) => { setKind(e.target.value as typeof kind); setConfirmed(false); setError('') }}
          className="mt-1 w-full rounded-xl border p-2">
          {deletingParent && <option value="delete">Eliminar también los reembolsos</option>}
          <option value="reassign">Reasignar a otro gasto</option>
          <option value="earnings">Convertir en ingreso ordinario</option>
        </select>
      </label>
      {kind === 'reassign' && <label className="block text-sm font-semibold">Nuevo gasto
        <select required value={parentId} onChange={(e) => { setParentId(e.target.value); setConfirmed(false) }} className="mt-1 w-full rounded-xl border p-2">
          <option value="">Selecciona un gasto</option>
          {transactions.filter((t) => isRefundableExpense(t) && t.id !== originalId).map((t) =>
            <option key={t.id} value={t.id}>{t.description || 'Gasto'} · {formatCurrency(t.amount, t.currency, hidden)} · {format(parseISO(t.date), 'd MMM yyyy', { locale: es })}</option>)}
        </select>
      </label>}
      {kind === 'earnings' && <label className="block text-sm font-semibold">Categoría de ingreso
        <select required value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="mt-1 w-full rounded-xl border p-2">
          <option value="">Selecciona una categoría</option>
          {categories.filter((c) => c.group === 'income').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>}
      <p className="rounded-xl bg-surface-container-low p-3 text-sm">
        {kind === 'delete' ? 'Se eliminarán el gasto y sus reembolsos. Los saldos se volverán a calcular.' :
          kind === 'reassign' ? 'El reembolso reducirá el nuevo gasto elegido. El dinero de la cuenta se conserva.' :
            'El dinero seguirá en la cuenta y se mostrará como ingreso.'}
      </p>
      {error.includes('exceso') && <label className="flex items-center gap-2 text-sm text-amber-800">
        <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} /> Confirmo el exceso
      </label>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={onClose} className="min-h-12 flex-1 rounded-xl border p-3">Cancelar</button>
        <button disabled={saving || (error.includes('exceso') && !confirmed)} className="min-h-12 flex-1 rounded-xl bg-secondary-fixed p-3 font-bold">Confirmar cambio</button>
      </div>
    </form>
  </div>
}
