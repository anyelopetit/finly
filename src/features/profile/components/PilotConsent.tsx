import { useEffect, useState } from 'react'
import { pilotTracker } from '@/lib/pilotMetrics'
import { ConfirmActionDialog } from '@/components/common/ConfirmActionDialog'
import { useDataStore } from '@/store/dataStore'

export function PilotConsent({ compact = false }: { compact?: boolean }) {
  const [enabled, setEnabled] = useState(pilotTracker.isEnabled)
  const [hasData, setHasData] = useState(pilotTracker.hasStored)
  const [notice, setNotice] = useState('')
  const [confirm, setConfirm] = useState(false)
  useEffect(() => {
    const update = () => { setEnabled(pilotTracker.isEnabled()); setHasData(pilotTracker.hasStored()) }
    window.addEventListener('storage', update)
    return () => window.removeEventListener('storage', update)
  }, [])
  const control = <>
    <p className="text-body-sm text-on-surface-variant">Si aceptas, este dispositivo contará aperturas y pasos de registro con un identificador aleatorio. No guarda montos, notas ni cuentas. Puedes descargar o borrar el resumen desde Ajustes.</p>
    <label className="flex min-h-12 items-center gap-3 font-semibold">
      <input type="checkbox" checked={enabled} className="h-5 w-5 accent-primary" onChange={(event) => {
        const next = event.target.checked
        const saved = pilotTracker.setConsent(next)
        if (saved && next && !useDataStore.getState().isDemoMode) pilotTracker.opened()
        setEnabled(pilotTracker.isEnabled())
        setHasData(pilotTracker.hasStored())
        setNotice(saved ? (next ? 'Medición activada en este dispositivo.' : 'Medición pausada.') : 'No se pudo guardar la preferencia. La medición queda pausada en esta sesión.')
      }} />
      Participar en la medición del piloto
    </label>
    {notice && <p role="status" className="text-body-sm">{notice}</p>}
  </>
  if (compact) return <details className="rounded-xl border border-hairline p-3 text-left">
    <summary className="cursor-pointer font-semibold text-primary">Participar en el piloto (opcional)</summary>
    {control}
  </details>
  return <section className="space-y-3 rounded-3xl bg-surface-container-lowest p-6 shadow-sm">
    <h2 className="text-label-lg font-bold text-on-surface">Medición del piloto</h2>
    {control}
    {hasData && <div className="flex flex-wrap gap-2">
      <button type="button" className="min-h-12 rounded-xl border px-3 font-bold text-primary" onClick={() => {
        const summary = pilotTracker.exportSummary()
        if (!summary) { setNotice('No hay resumen disponible.'); return }
        const url = URL.createObjectURL(new Blob([JSON.stringify(summary, null, 2)], { type: 'application/json' }))
        const link = document.createElement('a')
        link.href = url
        link.download = 'finly-resumen-piloto.json'
        link.click()
        URL.revokeObjectURL(url)
        setNotice('Resumen preparado. Compártelo solo si lo decides.')
      }}>Descargar resumen</button>
      <button type="button" className="min-h-12 rounded-xl border px-3 font-bold text-error" onClick={() => setConfirm(true)}>Borrar resumen</button>
    </div>}
    {confirm && <ConfirmActionDialog title="Borrar resumen del piloto" description="Se borrarán los conteos del piloto de este dispositivo. Tu libro financiero seguirá intacto." confirmLabel="Borrar resumen"
      onClose={() => setConfirm(false)} onConfirm={async () => {
        if (!pilotTracker.clear()) throw new Error('No se pudo borrar el resumen.')
        setEnabled(false); setHasData(false); setNotice('Resumen borrado.')
      }} />}
  </section>
}
