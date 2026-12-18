import { useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useCurrencyStore, usePrivacyStore, useUIStore } from '@/store'
import { useDataStore } from '@/store/dataStore'
import { convertMinor } from '@/lib/fx'
import { formatCurrency, todayISO } from '@/lib/calculations'
import { fromMinor, readMoneyField, MONEY_HINT, moneyFieldMinor } from '@/lib/money'
import { previewObligationPayment, type ObligationPosition } from '@/lib/obligations'
import { ObligationDialog, selectClass } from './ObligationDialog'
import { HumanDateInput } from '@/components/common/HumanDateInput'

export function PayDebtModal({ obligation, onClose }: { obligation: ObligationPosition; onClose: () => void }) {
  const accounts = useDataStore((s) => s.accounts)
  const pay = useDataStore((s) => s.payObligation)
  const rates = useCurrencyStore()
  const hidden = usePrivacyStore((s) => s.isHidden)
  const showNotice = useUIStore((s) => s.showNotice)
  const fx = { usd: rates.exchangeRate, usdt: rates.usdtRate, eur: rates.eurRate }
  const open = obligation.installments.filter((i) => i.remainingMinor > 0)
  const [installmentId, setInstallmentId] = useState(open[0]?.id ?? '')
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '')
  const suggested = (id: string, accId: string) => {
    const installment = open.find((i) => i.id === id)
    const account = accounts.find((a) => a.id === accId)
    return installment && account ? String(fromMinor(convertMinor(installment.remainingMinor, obligation.currency, account.currency, fx))) : ''
  }
  const [amount, setAmount] = useState(() => suggested(open[0]?.id ?? '', accounts[0]?.id ?? ''))
  const [date, setDate] = useState(todayISO())
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const requestId = useRef(crypto.randomUUID())
  const account = accounts.find((a) => a.id === accountId)
  const installment = open.find((i) => i.id === installmentId)
  let preview: ReturnType<typeof previewObligationPayment> | undefined
  let previewError = amount && readMoneyField(amount) === null ? MONEY_HINT : ''
  if (account && moneyFieldMinor(amount) > 0) {
    try {
      preview = previewObligationPayment(obligation, obligation.events, moneyFieldMinor(amount), account.currency, fx)
      if (installment && preview.amountMinor > installment.remainingMinor) previewError = 'El abono supera el pendiente de la cuota'
    } catch (err) { previewError = err instanceof Error ? err.message : 'Revisa el monto' }
  }
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!preview || previewError || busy) return
    setBusy(true)
    setError('')
    try {
      await pay({ requestId: requestId.current, obligationId: obligation.id, installmentId, accountId,
        amountMinor: moneyFieldMinor(amount), date, fx })
      showNotice(obligation.kind === 'receivable' ? 'Cobro registrado' : 'Abono registrado')
      onClose()
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo registrar el abono') }
    finally { setBusy(false) }
  }
  return <ObligationDialog title={obligation.kind === 'receivable' ? 'Registrar cobro' : 'Registrar abono'} onClose={onClose}>
    <form onSubmit={submit} className="space-y-3">
      <p className="text-body-sm">{obligation.counterparty}</p>
      {open.length > 1 && <label className="block text-label-md font-semibold">Cuota
        <select className={selectClass} value={installmentId} onChange={(e) => {
          setInstallmentId(e.target.value); setAmount(suggested(e.target.value, accountId))
        }} required>
          {open.map((i) => <option key={i.id} value={i.id}>
            Cuota {obligation.installments.findIndex((row) => row.id === i.id) + 1} · {fromMinor(i.remainingMinor)} {obligation.currency}
          </option>)}
        </select>
      </label>}
      <label className="block text-label-md font-semibold">Cuenta
        <select className={selectClass} value={accountId} onChange={(e) => {
          setAccountId(e.target.value); setAmount(suggested(installmentId, e.target.value))
        }} required>
          <option value="" disabled>Selecciona una cuenta</option>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}
        </select>
      </label>
      {!accounts.length && <p className="text-body-sm text-error">Crea una cuenta para registrar dinero real.</p>}
      <Input label={`Monto del abono (${accounts.find((a) => a.id === accountId)?.currency ?? 'moneda de cuenta'})`}
        inputMode="decimal" required value={amount} onChange={(e) => setAmount(e.target.value)} />
      <details><summary className="cursor-pointer font-bold text-primary">Ajustar fecha</summary>
        <HumanDateInput label="Fecha del abono" value={date} onChange={setDate} required />
      </details>
      {preview && !previewError && <div className="rounded-xl bg-surface-container-low p-3 text-body-sm space-y-1" aria-live="polite">
        <p>{obligation.kind === 'receivable' ? 'Recibes en' : 'Pagas desde'} {account?.name} {formatCurrency(moneyFieldMinor(amount), account?.currency ?? obligation.currency, hidden)}</p>
        <p className="font-bold">Quedan {formatCurrency(Math.max(0, obligation.remainingMinor - preview.amountMinor), obligation.currency, hidden)} {obligation.kind === 'receivable' ? 'por cobrar' : 'por pagar'}</p>
        {preview.interestMinor > 0 && <p>{formatCurrency(preview.interestMinor, obligation.currency, hidden)} corresponden a intereses</p>}
      </div>}
      {previewError && <p role="alert" className="text-error text-body-sm">{previewError}</p>}
      {error && <p role="alert" className="text-error">{error}</p>}
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-2">
        <Button type="button" variant="outline" className="px-3" onClick={onClose}>Cancelar</Button>
        <Button type="submit" fullWidth className="!text-white min-w-0 px-3" disabled={busy || !accountId || !installmentId || !preview || Boolean(previewError)}>{obligation.kind === 'receivable' ? 'Confirmar cobro' : 'Registrar abono'}</Button>
      </div>
    </form>
  </ObligationDialog>
}
