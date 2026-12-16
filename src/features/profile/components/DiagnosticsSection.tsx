import { useState } from 'react'
import { diagnosticsEndpoint, hasDiagnosticConsent, reportDiagnostic, setDiagnosticConsent } from '@/lib/diagnostics'

export function DiagnosticsSection() {
  const [enabled, setEnabled] = useState(hasDiagnosticConsent)
  const [notice, setNotice] = useState('')
  const [sending, setSending] = useState(false)
  return <section className="space-y-3 rounded-3xl bg-surface-container-lowest p-6 shadow-sm">
    <h2 className="text-label-lg font-bold text-on-surface">Diagnóstico voluntario</h2>
    <p className="text-body-sm text-on-surface-variant">Si lo activas, se enviarán códigos de fallos y la hora aproximada a {diagnosticsEndpoint ? new URL(diagnosticsEndpoint).host : 'un servicio de diagnóstico configurado'}. El libro funciona igual sin compartirlos.</p>
    {diagnosticsEndpoint ? <>
      <label className="flex min-h-12 items-center gap-3 font-semibold">
        <input type="checkbox" checked={enabled} className="h-5 w-5 accent-primary" onChange={(event) => {
          const next = event.target.checked
          const saved = setDiagnosticConsent(next)
          setEnabled(hasDiagnosticConsent())
          setNotice(saved ? (next ? 'Diagnóstico activado.' : 'Diagnóstico desactivado.') : 'No se pudo guardar la preferencia. El envío queda desactivado en esta sesión.')
        }} />
        Compartir diagnóstico
      </label>
      <button type="button" disabled={!enabled || sending} className="min-h-12 rounded-xl border px-4 font-bold text-primary disabled:opacity-50" onClick={async () => {
        setSending(true)
        const sent = await reportDiagnostic('test_alert')
        setNotice(sent ? 'Alerta de prueba enviada.' : 'No se pudo enviar la alerta. Puedes seguir usando Finly.')
        setSending(false)
      }}>Enviar alerta de prueba</button>
    </> : <p className="text-body-sm text-on-surface-variant">El servicio de diagnóstico no está configurado. No se envían diagnósticos.</p>}
    {notice && <p role="status" className="text-body-sm font-semibold">{notice}</p>}
  </section>
}
