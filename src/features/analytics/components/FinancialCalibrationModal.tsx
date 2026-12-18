import { useState } from 'react'
import { useDataStore } from '@/store/dataStore'
import { useCurrencyStore } from '@/store'
import { useDialogFocus } from '@/components/common/useDialogFocus'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { financialProfileAmounts } from '@/lib/financialProfile'
import { fromMinor, MAX_AMOUNT, parseDecimalInput } from '@/lib/money'
import type { FinancialPriority } from '@/types'

const priorities: { value: FinancialPriority; label: string }[] = [
  { value: 'emergency_fund', label: 'Fondo de emergencia' },
  { value: 'debt_payoff', label: 'Pagar deudas' },
  { value: 'investing', label: 'Organizar inversiones' },
  { value: 'savings_goal', label: 'Ahorrar para una meta' },
]

export function FinancialCalibrationModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  return isOpen ? <CalibrationForm onClose={onClose} /> : null
}

function CalibrationForm({ onClose }: { onClose: () => void }) {
  const profile = useDataStore((s) => s.profile)
  const updateProfile = useDataStore((s) => s.updateProfile)
  const { activeCurrency, exchangeRate, eurRate, usdtRate } = useCurrencyStore()
  const values = financialProfileAmounts(profile, activeCurrency, { usd: exchangeRate, eur: eurRate, usdt: usdtRate })
  const [income, setIncome] = useState(profile.is_financial_profile_calibrated ? String(fromMinor(values.income)) : '')
  const [expenses, setExpenses] = useState(profile.is_financial_profile_calibrated ? String(fromMinor(values.expenses)) : '')
  const [priority, setPriority] = useState<FinancialPriority>(profile.financial_priority ?? 'emergency_fund')
  const [step, setStep] = useState(1)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const close = () => { if (!saving) onClose() }
  const dialog = useDialogFocus<HTMLElement>(close)
  const valid = (value: string) => {
    const amount = parseDecimalInput(value)
    return amount !== null && amount <= MAX_AMOUNT
  }
  const next = () => {
    if (!valid(step === 1 ? income : expenses)) { setError('Escribe un monto válido, mayor o igual a cero.'); return }
    setError(''); setStep(step + 1)
  }
  const save = async () => {
    if (saving) return
    if (step < 3) { next(); return }
    if (!valid(income) || !valid(expenses)) { setError('Revisa los montos antes de guardar.'); return }
    setSaving(true)
    try {
      await updateProfile({
        monthly_estimated_income: parseDecimalInput(income)!, monthly_fixed_expenses: parseDecimalInput(expenses)!,
        financial_profile_currency: activeCurrency, financial_priority: priority, is_financial_profile_calibrated: true,
      })
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudieron guardar los datos.')
    } finally { setSaving(false) }
  }
  return <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
    <div className="absolute inset-0 bg-black/50" onClick={close} />
    <section ref={dialog} role="dialog" aria-modal="true" aria-label="Configurar mis datos"
      className="relative max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-3xl bg-surface-container-lowest p-6 shadow-2xl">
      <h2 className="text-headline-md font-bold text-on-surface">Configurar mis datos</h2>
      <p className="font-semibold text-primary">Paso {step} de 3</p>
      {step === 1 && <>
        <h3 className="text-headline-sm font-bold">¿Cuánto recibes al mes?</h3>
        <Input label={`Ingreso mensual estimado (${activeCurrency})`} inputMode="decimal"
          value={income} onChange={(e) => setIncome(e.target.value)} />
        <p className="text-body-sm text-on-surface-variant">Puedes escribir una estimación o cero.</p>
      </>}
      {step === 2 && <>
        <h3 className="text-headline-sm font-bold">¿Cuánto necesitas para lo básico?</h3>
        <Input label={`Gastos básicos al mes (${activeCurrency})`} inputMode="decimal"
          value={expenses} onChange={(e) => setExpenses(e.target.value)} />
        <p className="text-body-sm text-on-surface-variant">Incluye vivienda, comida, servicios y salud.</p>
      </>}
      {step === 3 && <>
        <h3 className="text-headline-sm font-bold">Revisa tus datos</h3>
        <p className="text-body-md">Ingreso mensual · {income} {activeCurrency}</p>
        <p className="text-body-md">Gastos básicos · {expenses} {activeCurrency}</p>
        <details className="rounded-xl bg-surface-container-low p-3">
          <summary className="cursor-pointer font-semibold text-primary">Objetivo personal</summary>
          <label className="mt-3 block text-body-sm font-semibold">Prioridad
            <select value={priority} onChange={(e) => setPriority(e.target.value as FinancialPriority)} className="mt-1 min-h-12 w-full rounded-xl bg-white px-3">
              {priorities.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </label>
        </details>
      </>}
      {error && <p role="alert" className="text-error">{error}</p>}
      <div className="flex gap-2">
        <Button variant="outline" fullWidth disabled={saving} onClick={() => { setError(''); if (step === 1) onClose(); else setStep(step - 1) }}>
          {step === 1 ? 'Cancelar' : 'Atrás'}
        </Button>
        <Button fullWidth disabled={saving} onClick={() => void save()}>{saving ? 'Guardando…' : step === 3 ? 'Guardar datos' : 'Continuar'}</Button>
      </div>
    </section>
  </div>
}
