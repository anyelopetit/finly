import { useDialogFocus } from './useDialogFocus'
import { useMemo, useRef, useState } from 'react'
import { useCurrencyStore, usePrivacyStore, useUIStore } from '@/store'
import { useDataStore } from '@/store/dataStore'
import { convertMinor, fxForTransaction } from '@/lib/fx'
import { expenseNetBreakdown, isRefundableExpense, type RefundInput } from '@/lib/refunds'
import { formatCurrency, todayISO } from '@/lib/calculations'
import { fromMinor, readMoneyField, MONEY_HINT, moneyFieldMinor } from '@/lib/money'
import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import { HumanDateInput } from '@/components/common/HumanDateInput'
import type { SettlementStatus } from '@/types'
import { X } from 'lucide-react'

export function RefundModal({ target, onClose }: {
  target: { parentId?: string; refundId?: string }; onClose: () => void
}) {
  const form = useDialogFocus(onClose)
  const { transactions, accounts, addRefund, editRefund } = useDataStore()
  const rates = useCurrencyStore()
  const hidden = usePrivacyStore((s) => s.isHidden)
  const showNotice = useUIStore((s) => s.showNotice)
  const [step, setStep] = useState(1)
  const existing = transactions.find((t) => t.id === target.refundId && t.nature === 'refund')
  const [parentId, setParentId] = useState(existing?.linked_transaction_id ?? target.parentId ?? '')
  const parent = transactions.find((t) => t.id === parentId)
  const [accountId, setAccountId] = useState(existing?.account_id ?? parent?.account_id ?? accounts[0]?.id ?? '')
  const account = accounts.find((a) => a.id === accountId)
  const [amount, setAmount] = useState(existing ? fromMinor(existing.amount).toFixed(2) : '')
  const [date, setDate] = useState(existing?.date ?? todayISO())
  const [status, setStatus] = useState<SettlementStatus>(existing?.settlement_status ?? 'settled')
  const [fx, setFx] = useState(() => ({
    usd: String(existing?.exchange_rate ?? rates.exchangeRate),
    usdt: String(existing?.market_rate ?? rates.usdtRate),
    eur: String(existing?.eur_rate ?? rates.eurRate),
  }))
  const initialRates = useRef({ ...fx })
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const submitting = useRef(false)
  const requestId = useRef(`refund-${crypto.randomUUID()}`)
  const snapshot = useMemo(() => ({ usd: Number(fx.usd), usdt: Number(fx.usdt), eur: Number(fx.eur) }), [fx])
  const minor = moneyFieldMinor(amount)
  const previousRefunds = transactions.filter((t) => t.id !== existing?.id)
  const refunded = parent ? expenseNetBreakdown(parent, previousRefunds, snapshot).refundedMinor : 0
  const currentRefund = parent && account && status === 'settled' ? convertMinor(minor, account.currency, parent.currency, snapshot) : 0
  const excess = !!(parent && account && status !== 'cancelled' && minor > 0 &&
    expenseNetBreakdown(parent, previousRefunds, snapshot).refundedMinor +
      convertMinor(minor, account.currency, parent.currency, snapshot) > parent.amount)

  async function save(event: React.FormEvent) {
    event.preventDefault()
    if (submitting.current) return
    if (!parent || !account || !Number.isSafeInteger(minor) || minor <= 0 || !date) {
      setError(readMoneyField(amount) === null ? MONEY_HINT : 'Selecciona el gasto, la cuenta y un monto válido.')
      return
    }
    if (step === 1) { setError(''); setStep(2); return }
    if (excess && !confirmed) { setError('Confirma el exceso para continuar.'); return }
    const input: RefundInput = {
      type: 'income', nature: 'refund', linked_transaction_id: parent.id, category_id: parent.category_id,
      amount: minor, currency: account.currency, account_id: account.id, date, settlement_status: status,
      exchange_rate: snapshot.usd, market_rate: snapshot.usdt, eur_rate: snapshot.eur,
      exchange_rate_source: (Object.keys(fx) as Array<keyof typeof fx>).some((key) => fx[key] !== initialRates.current[key])
        ? 'MANUAL' : existing?.exchange_rate_source ?? rates.source,
      exchange_rate_date: (Object.keys(fx) as Array<keyof typeof fx>).some((key) => fx[key] !== initialRates.current[key])
        ? date : existing?.exchange_rate_date ?? rates.effectiveDate,
      request_id: requestId.current,
      confirm_excess: confirmed,
    }
    try {
      submitting.current = true
      setSaving(true)
      if (existing) await editRefund(existing.id, input)
      else await addRefund(input)
      showNotice('Reembolso guardado')
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo guardar el reembolso')
    } finally { submitting.current = false; setSaving(false) }
  }

  return <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 sm:items-center sm:p-4">
    <form ref={form} onSubmit={save} role="dialog" aria-modal="true" aria-label="Reembolso"
      className="max-h-[92dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-t-3xl bg-white p-5 text-ink sm:rounded-3xl">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">{existing ? 'Editar reembolso' : 'Registrar reembolso'}</h2>
        <button type="button" aria-label="Cerrar" onClick={onClose}><X size={20} /></button>
      </div>
      <p className="font-bold text-primary">Paso {step} de 2 · {step === 1 ? 'Elegir gasto y cuenta' : 'Revisar reembolso'}</p>
      <p className="text-sm">El reembolso reduce el gasto original y suma a la cuenta elegida cuando se recibe.</p>
      {step === 1 && <>
      <label className="block text-sm font-semibold">Gasto original
        <select required value={parentId} onChange={(e) => { setParentId(e.target.value); setConfirmed(false) }}
          className="mt-1 w-full rounded-xl border p-2">
          <option value="">Selecciona un gasto liquidado</option>
          {transactions.filter(isRefundableExpense).map((t) => <option key={t.id} value={t.id}>
            {t.description || 'Gasto'} · {formatCurrency(t.amount, t.currency, hidden)} · {format(parseISO(t.date), 'd MMM yyyy', { locale: es })}
          </option>)}
        </select>
      </label>
      <label className="block text-sm font-semibold">Cuenta receptora
        <select required value={accountId} onChange={(e) => { setAccountId(e.target.value); setConfirmed(false) }}
          className="mt-1 w-full rounded-xl border p-2">
          <option value="">Selecciona una cuenta</option>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}
        </select>
      </label>
      <label className="block text-sm font-semibold">Monto {account?.currency}
        <input required inputMode="decimal" value={amount}
          onChange={(e) => { setAmount(e.target.value); setConfirmed(false) }} className="mt-1 min-h-12 w-full rounded-xl border p-3" />
      </label>
      </>}
      {step === 2 && <>
      <div className="grid grid-cols-2 gap-3">
        <HumanDateInput label="Fecha" value={date} onChange={setDate} required />
        <label className="text-sm font-semibold">Estado
          <select value={status} onChange={(e) => setStatus(e.target.value as SettlementStatus)} className="mt-1 w-full rounded-xl border p-2">
            <option value="settled">Recibido</option><option value="pending">Por recibir</option>
            {existing?.settlement_status === 'cancelled' && <option value="cancelled">Anulado</option>}
          </select>
        </label>
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer font-semibold">Ajustar tasas</summary>
        {(['usd', 'usdt', 'eur'] as const).map((key) => <label key={key} className="mt-2 flex items-center justify-between">
          {key.toUpperCase()} en VES
          <input inputMode="decimal" required value={fx[key]}
            onChange={(e) => { setFx({ ...fx, [key]: e.target.value.replace(',', '.') }); setConfirmed(false) }} className="w-32 rounded-lg border p-2" />
        </label>)}
      </details>
      {parent && <div className="rounded-xl bg-surface-container-low p-3 text-sm space-y-1">
        <p>Gastaste {formatCurrency(parent.amount, parent.currency, hidden)} · Reembolsos {formatCurrency(refunded + currentRefund, parent.currency, hidden)}</p>
        <p className="font-bold">Gasto final {formatCurrency(parent.amount - refunded - currentRefund, parent.currency, hidden)}</p>
      </div>}
      {excess && <label className="block rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
        El total reembolsado supera el gasto original.
        <span className="mt-2 flex items-center gap-2"><input type="checkbox" checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)} /> Confirmo el exceso</span>
      </label>}
      </>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        {step === 2 && <button type="button" onClick={() => setStep(1)} className="min-h-12 rounded-xl border px-4 font-bold">Atrás</button>}
        <button disabled={saving || !parent || !account || minor <= 0} className="min-h-12 flex-1 rounded-2xl bg-secondary-fixed p-3 font-bold">
          {saving ? 'Guardando…' : step === 1 ? 'Continuar' : 'Guardar reembolso'}
        </button>
      </div>
    </form>
  </div>
}
