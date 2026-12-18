import { useEffect, useRef, useState } from 'react'
import { HumanDateInput } from '@/components/common/HumanDateInput'
import { fromMinor, toEntryValue, readMoneyField, MONEY_HINT, moneyFieldMinor } from '@/lib/money'
import { scanPaymentReceipt } from '@/lib/scanPaymentReceipt'
import type { PaymentReceiptDraft } from '@/lib/paymentReceipt'
import { pilotTracker } from '@/lib/pilotMetrics'
import { useDataStore } from '@/store/dataStore'
import type { Account, Currency } from '@/types'

type ReviewedReceipt = { amountMinor: number; currency: Currency; date: string; reference: string; accountId: string }

export function ReceiptScan({ accounts, activeAccountId, kind, onApply, onClose }: {
  accounts: Account[]
  activeAccountId: string
  kind: 'gasto' | 'ingreso'
  onApply: (receipt: ReviewedReceipt) => void
  onClose: () => void
}) {
  const controller = useRef<AbortController | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [original, setOriginal] = useState<PaymentReceiptDraft | null>(null)
  const [amount, setAmount] = useState('')
  const [currency, setCurrency] = useState<Currency | ''>('')
  const [date, setDate] = useState('')
  const [reference, setReference] = useState('')
  const [accountId, setAccountId] = useState('')
  useEffect(() => () => { controller.current?.abort() }, [])
  const chooseAccount = (next: Currency | '') => {
    const matches = accounts.filter((a) => a.currency === next)
    return matches.find((a) => a.id === activeAccountId)?.id ?? (matches.length === 1 ? matches[0].id : '')
  }
  const scan = async (file: File) => {
    controller.current?.abort()
    const current = new AbortController()
    controller.current = current
    setBusy(true); setError(''); setOriginal(null)
    try {
      const result = await scanPaymentReceipt(file, current.signal)
      if (current.signal.aborted) return
      setOriginal(result)
      setAmount(result.amountMinor ? toEntryValue(fromMinor(result.amountMinor)) : '')
      setCurrency(result.currency ?? '')
      setDate(result.date ?? '')
      setReference(result.reference ?? '')
      setAccountId(chooseAccount(result.currency ?? ''))
      if (!useDataStore.getState().isDemoMode) pilotTracker.ocrCompleted()
    } catch (cause) {
      if (!current.signal.aborted) setError(cause instanceof Error && cause.message.startsWith('Elige una imagen')
        ? cause.message : 'No se pudo leer la imagen. Puedes registrar el movimiento manualmente.')
    } finally { if (!current.signal.aborted) setBusy(false) }
  }
  const minor = moneyFieldMinor(amount)
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) && new Date(date + 'T00:00:00Z').toISOString().slice(0, 10) === date
  const ready = Boolean(original && minor > 0 && minor <= 99_999_999_999 && currency && validDate &&
    accounts.some((a) => a.id === accountId && a.currency === currency))
  return <section aria-label="Leer comprobante" className="mt-3 space-y-3 rounded-2xl bg-surface-container-low p-4">
    <h3 className="font-bold text-on-surface">Leer comprobante de Pago Móvil</h3>
    <p className="text-sm text-on-surface-variant">Se preparará un {kind}. La imagen se procesa en este dispositivo. La primera lectura necesita conexión para preparar el lector. Revisa los datos antes de guardar.</p>
    {!original && <label className="block text-sm font-bold">
      Elegir captura
      <input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} className="mt-2 block w-full text-sm"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          if (file) void scan(file)
        }} />
    </label>}
    {busy && <p role="status">Leyendo la captura…</p>}
    {error && <p role="alert" className="text-sm text-error">{error}</p>}
    {original && <>
      <p className="font-bold text-primary">Revisa los datos encontrados</p>
      {amount && readMoneyField(amount) === null && <p role="alert">{MONEY_HINT}</p>}
      {original.amountMinor === null && <p className="text-sm">No se reconoció el monto. Escríbelo desde el comprobante.</p>}
      <label className="block font-semibold">Monto
        <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className="mt-1 block min-h-12 w-full rounded-xl border bg-white px-3" />
      </label>
      <label className="block font-semibold">Moneda
        <select value={currency} onChange={(e) => { const next = e.target.value as Currency | ''; setCurrency(next); setAccountId(chooseAccount(next)) }}
          className="mt-1 block min-h-12 w-full rounded-xl border bg-white px-3">
          <option value="">Elige la moneda</option>{(['VES', 'USD', 'EUR', 'USDT'] as const).map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
      <HumanDateInput label="Fecha" value={date} onChange={setDate} required />
      <label className="block font-semibold">Cuenta
        <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className="mt-1 block min-h-12 w-full rounded-xl border bg-white px-3">
          <option value="">Elige una cuenta</option>{accounts.filter((a) => a.currency === currency).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </label>
      <label className="block font-semibold">Referencia (opcional)
        <input inputMode="numeric" value={reference} maxLength={20} onChange={(e) => setReference(e.target.value.replace(/\D/g, ''))}
          className="mt-1 block min-h-12 w-full rounded-xl border bg-white px-3" />
      </label>
      <button type="button" disabled={!ready} className="min-h-12 rounded-xl bg-primary px-4 font-bold text-white disabled:opacity-50" onClick={() => {
        if (!ready || !currency) return
        if (!useDataStore.getState().isDemoMode && (minor !== original.amountMinor || currency !== original.currency ||
          date !== original.date || (reference || null) !== original.reference)) pilotTracker.ocrCorrected()
        onApply({ amountMinor: minor, currency, date, reference, accountId })
      }}>Usar estos datos</button>
    </>}
    <button type="button" className="min-h-12 rounded-xl px-3 font-bold text-primary" onClick={() => { controller.current?.abort(); onClose() }}>
      {busy ? 'Cancelar y escribir a mano' : 'Volver al formulario'}
    </button>
  </section>
}
