import { useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useDataStore } from '@/store/dataStore'
import { fromMinor, toMinor } from '@/lib/money'
import { splitInstallments, type ObligationPosition } from '@/lib/obligations'
import type { Currency, ObligationKind } from '@/types'
import { ObligationDialog, selectClass } from './ObligationDialog'

interface Props {
  onClose: () => void
  activeCurrency: Currency
  obligation?: ObligationPosition
}
type DraftInstallment = { id: string; amount: string; date: string }

export function NewDebtModal({ onClose, activeCurrency, obligation }: Props) {
  const create = useDataStore((s) => s.createObligation)
  const update = useDataStore((s) => s.updateObligationSchedule)
  const requestId = useRef(crypto.randomUUID())
  const [name, setName] = useState(obligation?.counterparty ?? '')
  const [kind, setKind] = useState<ObligationKind>(obligation?.kind ?? 'payable')
  const [currency, setCurrency] = useState<Currency>(obligation?.currency ?? activeCurrency)
  const [principal, setPrincipal] = useState(obligation ? String(fromMinor(obligation.principalMinor)) : '')
  const [total, setTotal] = useState(obligation ? String(fromMinor(obligation.expectedTotalMinor)) : '')
  const [count, setCount] = useState(obligation?.installments.length ?? 1)
  const [rows, setRows] = useState<DraftInstallment[]>(obligation
    ? obligation.installments.map((i) => ({ id: i.id, amount: String(fromMinor(i.amountMinor)), date: i.dueDate ?? '' }))
    : [{ id: 'i1', amount: '', date: '' }])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const distribute = (nextTotal: string, nextCount: number) => {
    setCount(nextCount)
    if (!Number.isInteger(nextCount) || nextCount < 1 || nextCount > 360) return
    let amounts: number[]
    try { amounts = splitInstallments(toMinor(Number(nextTotal)), nextCount) } catch { amounts = Array<number>(nextCount).fill(0) }
    setRows((previous) => amounts.map((amount, index) => ({
      id: previous[index]?.id ?? `i${index + 1}`,
      amount: amount ? String(fromMinor(amount)) : '', date: previous[index]?.date ?? '',
    })))
  }
  const changeRow = (index: number, field: 'amount' | 'date', value: string) =>
    setRows((previous) => previous.map((row, i) => i === index ? { ...row, [field]: value } : row))
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const installments = rows.map((r) => ({ amountMinor: toMinor(Number(r.amount)), dueDate: r.date || null }))
      if (obligation) {
        await update(obligation.id, installments.map((i, index) => ({
          ...i, id: obligation.installments.find((old) => old.id === rows[index].id)?.id ?? `${obligation.id}-${requestId.current}-${index}`,
        })), requestId.current)
      } else {
        await create({ requestId: requestId.current, kind, counterparty: name, currency,
          principalMinor: toMinor(Number(principal)), expectedTotalMinor: toMinor(Number(total || principal)), installments })
      }
      onClose()
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo guardar') }
    finally { setBusy(false) }
  }
  return (
    <ObligationDialog title={obligation ? 'Editar cuotas' : 'Registrar obligación'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        {!obligation && <>
          <label className="block text-label-md font-semibold">Tipo de obligación
            <select className={selectClass} value={kind} onChange={(e) => setKind(e.target.value as ObligationKind)}>
              <option value="payable">Por pagar</option><option value="receivable">Por cobrar</option><option value="bnpl">Compra en cuotas</option>
            </select>
          </label>
          <Input label="Nombre de la obligación" value={name} onChange={(e) => setName(e.target.value)} required />
          <label className="block text-label-md font-semibold">Moneda
            <select className={selectClass} value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
              {(['USD', 'VES', 'USDT', 'EUR'] as const).map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <Input label="Capital pendiente" type="number" min="0.01" step="0.01" required value={principal}
            onChange={(e) => { setPrincipal(e.target.value); if (!total) distribute(e.target.value, count) }} />
          <Input label="Total previsto con intereses (opcional)" type="number" min="0.01" step="0.01" value={total}
            onChange={(e) => { setTotal(e.target.value); distribute(e.target.value || principal, count) }} />
        </>}
        <Input label="Cantidad de cuotas" type="number" min="1" max="360" step="1" value={count}
          onChange={(e) => distribute(total || principal || String(fromMinor(obligation?.expectedTotalMinor ?? 0)), Number(e.target.value))} required />
        <button type="button" className="text-primary text-label-md font-bold"
          onClick={() => distribute(total || principal || String(fromMinor(obligation?.expectedTotalMinor ?? 0)), count)}>
          Distribuir en cuotas
        </button>
        <div className="space-y-3">
          {rows.map((row, index) => <div key={row.id} className="rounded-xl bg-surface-container-low p-3 space-y-2">
            <p className="text-label-md font-bold">Cuota {index + 1}</p>
            <Input label={`Monto cuota ${index + 1}`} type="number" min="0.01" step="0.01" required value={row.amount}
              onChange={(e) => changeRow(index, 'amount', e.target.value)} />
            <Input label={`Vencimiento cuota ${index + 1}`} type="date" value={row.date}
              onChange={(e) => changeRow(index, 'date', e.target.value)} />
          </div>)}
        </div>
        <p className="text-body-sm text-on-surface-variant">El calendario no modifica el saldo de tus cuentas.</p>
        {error && <p role="alert" className="text-error">{error}</p>}
        <div className="flex gap-2">
          <Button type="button" variant="outline" fullWidth onClick={onClose}>Cancelar</Button>
          <Button type="submit" fullWidth disabled={busy}>Guardar</Button>
        </div>
      </form>
    </ObligationDialog>
  )
}
