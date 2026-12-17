import { useDialogFocus } from './useDialogFocus'
import { useState } from 'react'
import { useDataStore } from '@/store/dataStore'
import { fromMinor, MAX_AMOUNT, parseDecimalInput, toMinor } from '@/lib/money'

export function EditExpenseDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const form = useDialogFocus(onClose)
  const { transactions, categories, updateTransaction } = useDataStore()
  const transaction = transactions.find((t) => t.id === id)!
  const [amount, setAmount] = useState(fromMinor(transaction.amount).toFixed(2))
  const [categoryId, setCategoryId] = useState(transaction.category_id)
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (saving) return
    const value = parseDecimalInput(amount)
    if (value === null || value <= 0 || value > MAX_AMOUNT) {
      setError('Escribe un monto válido con hasta dos decimales.')
      return
    }
    try {
      setSaving(true)
      await updateTransaction(id, { amount: toMinor(value), category_id: categoryId }, confirmed)
      onClose()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo editar el gasto') }
    finally { setSaving(false) }
  }
  return <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 sm:items-center sm:p-4">
    <form ref={form} role="dialog" aria-modal="true" aria-label="Editar gasto" onSubmit={submit}
      className="w-full max-w-md space-y-4 rounded-3xl bg-white p-5 text-ink">
      <h2 className="text-xl font-bold">Editar gasto</h2>
      <label className="block text-sm font-semibold">Monto {transaction.currency}
        <input required type="text" inputMode="decimal" value={amount}
          onChange={(e) => { setAmount(e.target.value); setConfirmed(false); setError('') }} className="mt-1 w-full rounded-xl border p-2" />
      </label>
      <label className="block text-sm font-semibold">Categoría
        <select required value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="mt-1 w-full rounded-xl border p-2">
          {categories.filter((c) => c.group === 'expense').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      {error.includes('exceso') && <label className="flex items-center gap-2 text-sm text-amber-800">
        <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} /> Confirmo el exceso
      </label>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={onClose} className="flex-1 rounded-xl border p-3">Cancelar</button>
        <button disabled={saving || (error.includes('exceso') && !confirmed)} className="flex-1 rounded-xl bg-secondary-fixed p-3 font-bold">Guardar cambios</button>
      </div>
    </form>
  </div>
}
