import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useDataStore } from '@/store/dataStore'
import { ObligationDialog } from './ObligationDialog'
import { MAX_AMOUNT, parseDecimalInput } from '@/lib/money'

interface ContributeModalProps {
  initialAmount?: string
  goalId: string | null
  onClose: () => void
  onContribute: (goalId: string, amount: number, note?: string) => void
}

export function ContributeModal({ goalId, initialAmount = '', onClose, onContribute }: ContributeModalProps) {
  const goal = useDataStore((state) => state.goals.find((item) => item.id === goalId))
  const [amount, setAmount] = useState(initialAmount)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const close = () => { setAmount(initialAmount); setNote(''); setError(''); onClose() }
  if (!goalId) return null

  return <ObligationDialog title="Aportar a la meta" onClose={close}>
    <p className="mb-3 text-body-md text-on-surface-variant">Meta · {goal?.name ?? 'Tu meta'}</p>
    <form className="space-y-3" onSubmit={(event) => {
      event.preventDefault()
      const value = parseDecimalInput(amount)
      if (value === null || value <= 0 || value > MAX_AMOUNT) { setError('Escribe un monto válido mayor que cero.'); return }
      try { onContribute(goalId, value, note.trim()); close() }
      catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo guardar el aporte.') }
    }}>
      <Input label={`Monto del aporte${goal ? ` (${goal.currency})` : ''}`} inputMode="decimal"
        placeholder="50,00" value={amount} onChange={(e) => setAmount(e.target.value)} required />
      <details className="rounded-xl bg-surface-container-low p-3">
        <summary className="min-h-10 cursor-pointer font-semibold text-primary">Añadir nota (opcional)</summary>
        <Input label="Nota del aporte" value={note} onChange={(e) => setNote(e.target.value)} />
      </details>
      {error && <p role="alert" className="text-error">{error}</p>}
      <Button type="submit" fullWidth>Guardar aporte</Button>
      <Button type="button" variant="outline" fullWidth onClick={close}>Cancelar</Button>
    </form>
  </ObligationDialog>
}
