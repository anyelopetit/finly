import { useState } from 'react'
import { useDialogFocus } from './useDialogFocus'

export function ConfirmActionDialog({ title, description, confirmLabel, onClose, onConfirm }: {
  title: string
  description: string
  confirmLabel: string
  onClose: () => void
  onConfirm: () => Promise<void>
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const form = useDialogFocus(() => { if (!busy) onClose() })
  return <div className="fixed inset-0 z-[110] flex items-end justify-center bg-black/40 p-4 sm:items-center">
    <form ref={form} role="dialog" aria-modal="true" aria-label={title} onSubmit={async (event) => {
      event.preventDefault()
      if (busy) return
      setBusy(true)
      try { await onConfirm(); onClose() }
      catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo completar la acción') }
      finally { setBusy(false) }
    }} className="w-full max-w-md space-y-4 rounded-3xl bg-white p-5 text-ink shadow-xl">
      <h2 className="text-xl font-bold">{title}</h2>
      <p className="text-base">{description}</p>
      {error && <p role="alert" className="text-error">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={onClose} className="min-h-12 flex-1 rounded-xl border px-4 font-bold">Volver</button>
        <button type="submit" disabled={busy} className="min-h-12 flex-1 rounded-xl bg-primary px-4 font-bold text-white">{busy ? 'Guardando…' : confirmLabel}</button>
      </div>
    </form>
  </div>
}
