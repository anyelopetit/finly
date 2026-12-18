import { useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useDataStore } from '@/store/dataStore'
import { ObligationDialog } from './ObligationDialog'
import { MAX_AMOUNT, parseDecimalInput } from '@/lib/money'

interface ContributeModalProps {
  initialAmount?: string
  goalId: string | null
  onClose: () => void
  onContribute: (goalId: string, amount: number, note?: string, requestId?: string) => Promise<void>
}

export function ContributeModal({ goalId, initialAmount = '', onClose, onContribute }: ContributeModalProps) {
  const goal = useDataStore((state) => state.goals.find((item) => item.id === goalId))
  const [amount, setAmount] = useState(initialAmount)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const requestId = useRef(crypto.randomUUID())
  const close = () => { setAmount(initialAmount); setNote(''); setError(''); requestId.current = crypto.randomUUID(); onClose() }
  if (!goalId) return null

  return <ObligationDialog title="Aportar a la meta" onClose={() => { if (!saving) close() }}>
    <p className="mb-3 text-body-md text-on-surface-variant">Meta · {goal?.name ?? 'Tu meta'}</p>
    <form className="space-y-3" onSubmit={async (event) => {
      event.preventDefault()
      if (saving) return
      const value = parseDecimalInput(amount)
      if (value === null || value <= 0 || value > MAX_AMOUNT) { setError('Escribe un monto válido mayor que cero.'); return }
      try { setSaving(true); await onContribute(goalId, value, note.trim(), requestId.current); close() }
      catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo guardar el aporte.') }
      finally { setSaving(false) }
    }}>
      <Input label={`Monto del aporte${goal ? ` (${goal.currency})` : ''}`} inputMode="decimal"
        placeholder="50,00" value={amount} onChange={(e) => setAmount(e.target.value)} required />
      <details className="rounded-xl bg-surface-container-low p-3">
        <summary className="min-h-10 cursor-pointer font-semibold text-primary">Añadir nota (opcional)</summary>
        <Input label="Nota del aporte" value={note} onChange={(e) => setNote(e.target.value)} />
      </details>
      {error && <p role="alert" className="text-error">{error}</p>}
      <Button type="submit" fullWidth disabled={saving}>{saving ? 'Guardando…' : 'Guardar aporte'}</Button>
      <Button type="button" variant="outline" fullWidth disabled={saving} onClick={close}>Cancelar</Button>
    </form>
  </ObligationDialog>
}
