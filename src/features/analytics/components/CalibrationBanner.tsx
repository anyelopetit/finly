import { useState } from 'react'
import { useDataStore } from '@/store/dataStore'
import { FinancialCalibrationModal } from './FinancialCalibrationModal'

export function CalibrationBanner() {
  const calibrated = useDataStore((state) => state.profile.is_financial_profile_calibrated)
  const [open, setOpen] = useState(false)
  return <section className="space-y-2 rounded-2xl border border-hairline bg-surface-container-lowest p-4">
    <h2 className="text-headline-sm font-bold text-on-surface">Planificación personal</h2>
    <p className="text-body-sm text-on-surface-variant">{calibrated ? 'Revisa tus gastos básicos si cambiaron.' : 'Para estimar cuánto te duraría el dinero, indica tus gastos básicos del mes. Es opcional.'}</p>
    <button type="button" onClick={() => setOpen(true)} className="min-h-12 rounded-xl bg-surface-container-low px-4 font-bold text-primary">
      {calibrated ? 'Editar mis datos' : 'Configurar mis datos'}
    </button>
    <FinancialCalibrationModal isOpen={open} onClose={() => setOpen(false)} />
  </section>
}
