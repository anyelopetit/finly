import { useState } from 'react'
import { ChevronDown, Wallet } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { ManageAccountsModal } from '@/features/accounts/components/ManageAccountsModal'
import { useDataStore } from '@/store/dataStore'
import type { Profile } from '@/types'
import { parseDecimalInput } from '@/lib/money'

interface ProfileFormProps {
  profile: Profile
  exchangeRate: number
  onSave: (updates: Partial<Profile>, newRate?: number) => Promise<void>
}

export function ProfileForm({ profile, exchangeRate, onSave }: ProfileFormProps) {
  const accounts = useDataStore((state) => state.accounts)
  const [name, setName] = useState(profile.display_name)
  const [rateInput, setRateInput] = useState<string | null>(null)
  const [rateError, setRateError] = useState('')
  const [nameError, setNameError] = useState('')
  const [saving, setSaving] = useState(false)
  const [isAccountsOpen, setIsAccountsOpen] = useState(false)

  return (
    <section className="space-y-4 rounded-3xl bg-surface-container-lowest p-5 shadow-sm">
      <h2 className="text-headline-sm font-bold text-on-surface">Tu perfil</h2>
      <form className="space-y-3" onSubmit={async (event) => {
        event.preventDefault()
        if (saving) return
        setSaving(true)
        try { await onSave({ display_name: name.trim() }); setNameError('') }
        catch (cause) { setNameError(cause instanceof Error ? cause.message : 'No se pudo guardar el perfil.') }
        finally { setSaving(false) }
      }}>
        <Input label="Tu nombre o apodo" leftIcon="person" value={name}
          onChange={(event) => setName(event.target.value)} />
        {nameError && <p role="alert" className="text-error">{nameError}</p>}
        {name.trim() !== (profile.display_name ?? '') && <Button type="submit" fullWidth disabled={saving}>{saving ? 'Guardando…' : 'Guardar nombre'}</Button>}
      </form>
      <div className="flex items-center gap-3 border-t border-hairline pt-4">
        <Wallet className="h-5 w-5 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <h3 className="font-bold text-on-surface">Cuentas</h3>
          <p className="text-body-sm text-on-surface-variant">{accounts.length} registradas</p>
        </div>
        <button type="button" onClick={() => setIsAccountsOpen(true)}
          className="min-h-12 rounded-xl bg-surface-container-low px-4 font-bold text-primary">Gestionar</button>
      </div>
      <details className="group border-t border-hairline pt-2">
        <summary className="flex min-h-12 cursor-pointer items-center justify-between font-semibold text-primary">Cambiar tasa manualmente
          <ChevronDown aria-hidden="true" className="h-4 w-4 group-open:rotate-180" />
        </summary>
        <form className="space-y-3 pb-2" onSubmit={async (event) => {
          event.preventDefault()
          if (saving) return
          const rate = parseDecimalInput(rateInput ?? String(exchangeRate), 6)
          if (rate === null || rate <= 0) {
            setRateError('Escribe una tasa mayor que cero.')
            return
          }
          setSaving(true)
          try { await onSave({}, rate); setRateError(''); setRateInput(null) }
          catch (cause) { setRateError(cause instanceof Error ? cause.message : 'No se pudo guardar la tasa.') }
          finally { setSaving(false) }
        }}>
          <p className="text-body-sm text-on-surface-variant">La tasa manual se usará para nuevas conversiones. Los movimientos anteriores conservan su tasa.</p>
          <Input label="Bolívares por 1 USD" inputMode="decimal"
            value={rateInput ?? String(exchangeRate)} onChange={(event) => setRateInput(event.target.value)} />
          {rateError && <p role="alert" className="text-error">{rateError}</p>}
          <Button type="submit" fullWidth disabled={saving}>{saving ? 'Guardando…' : 'Guardar tasa'}</Button>
        </form>
      </details>
      <ManageAccountsModal isOpen={isAccountsOpen} onClose={() => setIsAccountsOpen(false)} />
    </section>
  )
}
