import { useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { HumanDateInput } from '@/components/common/HumanDateInput'
import { ObligationDialog } from './ObligationDialog'
import { MAX_AMOUNT, parseDecimalInput } from '@/lib/money'
import type { CreateGoalInput, Currency } from '@/types'

interface NewGoalModalProps {
  isOpen: boolean
  onClose: () => void
  onSave: (input: CreateGoalInput, requestId: string) => Promise<unknown>
  activeCurrency: Currency
}

export function NewGoalModal({ isOpen, onClose, onSave, activeCurrency }: NewGoalModalProps) {
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState('🎯')
  const [target, setTarget] = useState('')
  const [deadline, setDeadline] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const requestId = useRef(crypto.randomUUID())
  if (!isOpen) return null

  return <ObligationDialog title="Nueva meta de ahorro" onClose={() => { if (!saving) onClose() }}>
    <p className="mb-3 text-body-md text-on-surface-variant">Elige qué quieres ahorrar y cuánto necesitas.</p>
    <form className="space-y-3" onSubmit={async (event) => {
      event.preventDefault()
      if (saving) return
      const amount = parseDecimalInput(target)
      if (!name.trim() || amount === null || amount <= 0 || amount > MAX_AMOUNT) { setError('Escribe un nombre y un monto válido mayor que cero.'); return }
      try {
        setSaving(true)
        await onSave({ name: name.trim(), emoji, target_amount: amount, currency: activeCurrency, deadline: deadline || undefined }, requestId.current)
        requestId.current = crypto.randomUUID()
        setName(''); setEmoji('🎯'); setTarget(''); setDeadline(''); setError(''); onClose()
      } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo guardar la meta.') }
      finally { setSaving(false) }
    }}>
      <Input label="Nombre de la meta" placeholder="Ej. Vacaciones" value={name} onChange={(e) => setName(e.target.value)} required />
      <Input label={`Monto objetivo (${activeCurrency})`} inputMode="decimal"
        placeholder="500,00" value={target} onChange={(e) => setTarget(e.target.value)} required />
      <details className="rounded-xl bg-surface-container-low p-3">
        <summary className="min-h-10 cursor-pointer font-semibold text-primary">Opciones de la meta</summary>
        <div className="space-y-3 pt-2">
          <HumanDateInput label="Fecha objetivo (opcional)" value={deadline} onChange={setDeadline} />
          {deadline && <button type="button" className="font-semibold text-primary" onClick={() => setDeadline('')}>Quitar fecha</button>}
          <fieldset><legend className="text-body-sm font-semibold">Icono</legend>
            <div className="flex flex-wrap gap-2">{['🎯', '🏠', '✈️', '🚗', '💰'].map((icon) =>
              <button type="button" key={icon} aria-label={`Icono ${icon}`} aria-pressed={emoji === icon}
                className={`min-h-12 min-w-12 rounded-xl border text-xl ${emoji === icon ? 'border-primary bg-primary-fixed' : 'border-hairline bg-white'}`}
                onClick={() => setEmoji(icon)}>{icon}</button>)}
            </div>
          </fieldset>
        </div>
      </details>
      {error && <p role="alert" className="text-error">{error}</p>}
      <Button type="submit" fullWidth disabled={saving}>{saving ? 'Guardando…' : 'Crear meta'}</Button>
      <Button type="button" variant="outline" fullWidth disabled={saving} onClick={onClose}>Cancelar</Button>
    </form>
  </ObligationDialog>
}
