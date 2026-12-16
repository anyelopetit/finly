import { useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useCurrencyStore } from '@/store'
import { useDataStore } from '@/store/dataStore'
import { convertMinor } from '@/lib/fx'
import { formatCurrency, todayISO } from '@/lib/calculations'
import { fromMinor, toMinor } from '@/lib/money'
import { previewObligationPayment, type ObligationPosition } from '@/lib/obligations'
import { ObligationDialog, selectClass } from './ObligationDialog'

export function PayDebtModal({ obligation, onClose }: { obligation: ObligationPosition; onClose: () => void }) {
  const accounts = useDataStore((s) => s.accounts)
  const pay = useDataStore((s) => s.payObligation)
  const rates = useCurrencyStore()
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
  let previewError = ''
  if (account && Number(amount) > 0) {
    try {
      preview = previewObligationPayment(obligation, obligation.events, toMinor(Number(amount)), account.currency, fx)
      if (installment && preview.amountMinor > installment.remainingMinor) previewError = 'El abono supera el pendiente de la cuota'
    } catch (err) { previewError = err instanceof Error ? err.message : 'Revisa el monto' }
  }
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await pay({ requestId: requestId.current, obligationId: obligation.id, installmentId, accountId,
        amountMinor: toMinor(Number(amount)), date, fx })
      onClose()
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo registrar el abono') }
    finally { setBusy(false) }
  }
  return <ObligationDialog title={obligation.kind === 'receivable' ? 'Registrar cobro' : 'Registrar abono'} onClose={onClose}>
    <form onSubmit={submit} className="space-y-3">
      <p className="text-body-sm">{obligation.counterparty}</p>
      <label className="block text-label-md font-semibold">Cuota
        <select className={selectClass} value={installmentId} onChange={(e) => {
          setInstallmentId(e.target.value); setAmount(suggested(e.target.value, accountId))
        }} required>
          {open.map((i) => <option key={i.id} value={i.id}>
            Cuota {obligation.installments.findIndex((row) => row.id === i.id) + 1} · {fromMinor(i.remainingMinor)} {obligation.currency}
          </option>)}
        </select>
      </label>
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
        type="number" min="0.01" step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} />
      <Input label="Fecha del abono" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
      {preview && !previewError && <div className="rounded-xl bg-surface-container-low p-3 text-body-sm space-y-1" aria-live="polite">
        {account?.currency !== obligation.currency && <p>Equivale a {formatCurrency(preview.amountMinor, obligation.currency)} de la cuota</p>}
        <p>{formatCurrency(preview.principalMinor, obligation.currency)} a capital</p>
        {preview.interestMinor > 0 && <p>{formatCurrency(preview.interestMinor, obligation.currency)} a intereses</p>}
      </div>}
      {previewError && <p role="alert" className="text-error text-body-sm">{previewError}</p>}
      {error && <p role="alert" className="text-error">{error}</p>}
      <div className="flex gap-2">
        <Button type="button" variant="outline" fullWidth onClick={onClose}>Cancelar</Button>
        <Button type="submit" fullWidth className="!text-white" disabled={busy || !accountId || !installmentId || !preview || Boolean(previewError)}>{obligation.kind === 'receivable' ? 'Confirmar cobro' : 'Registrar abono'}</Button>
      </div>
    </form>
  </ObligationDialog>
}
