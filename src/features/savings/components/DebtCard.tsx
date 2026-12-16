import { useState } from 'react'
import { formatCurrency, todayISO } from '@/lib/calculations'
import type { ObligationPosition } from '@/lib/obligations'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { useCurrencyStore, usePrivacyStore } from '@/store'
import { useDataStore } from '@/store/dataStore'

interface Props {
  obligation: ObligationPosition
  onPay: () => void
  onEdit: () => void
}

const statusLabels = { paid: 'Cubierta', overdue: 'Vencida', partial: 'Parcial', planned: 'Prevista' }

export function DebtCard({ obligation: o, onPay, onEdit }: Props) {
  const { isHidden } = usePrivacyStore()
  const rates = useCurrencyStore()
  const reverse = useDataStore((s) => s.reverseObligationPayment)
  const writeOff = useDataStore((s) => s.writeOffObligation)
  const [error, setError] = useState('')
  const [expanded, setExpanded] = useState(false)
  const progress = o.paidMinor / o.expectedTotalMinor * 100
  const last = o.events[o.events.length - 1]
  const operations = [...new Set(o.events.map((e) => e.operationId))]
  const run = async (action: () => Promise<void>) => {
    setError('')
    try { await action() } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo completar la operación') }
  }
  const money = (value: number) => formatCurrency(value, o.currency, isHidden)
  return <div className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm space-y-3">
    <div className="flex justify-between gap-2 items-start">
      <div><h3 className="text-label-lg font-bold text-on-surface">{o.counterparty}</h3>
        <p className="text-body-sm text-on-surface-variant">{o.kind === 'receivable' ? 'Por cobrar' : 'Por pagar'}</p></div>
      <div className="text-right"><span className="text-label-lg font-bold text-on-surface">{money(o.remainingMinor)}</span>
        <p className="text-label-sm text-on-surface-variant">Pendiente</p></div>
    </div>
    <ProgressBar value={progress} barClassName="bg-secondary" />
    <button className="text-primary text-label-md font-bold" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
      {expanded ? 'Ocultar cuotas' : 'Ver cuotas'} ({o.installments.length})
    </button>
    {expanded && <div className="space-y-2">
      {o.installments.map((i, index) => <div key={i.id} className="bg-surface-container-low rounded-xl p-3">
        <p className="font-semibold text-label-md">Cuota {index + 1} · {statusLabels[i.status]}</p>
        <p className="text-body-sm text-on-surface-variant">{i.dueDate ? `Vence ${i.dueDate}` : 'Sin vencimiento'} · {money(i.remainingMinor)} pendiente</p>
      </div>)}
      {operations.length > 1 && <div className="space-y-2">
        <p className="text-label-md font-bold">Historial de abonos</p>
        {operations.slice(0, -1).reverse().map((id) => {
          const group = o.events.filter((e) => e.operationId === id)
          return <div key={id} className="flex flex-wrap justify-between gap-2 text-body-sm">
            <span>{group[0].date} · {money(group.reduce((sum, e) => sum + e.amountMinor, 0))}</span>
            <button className="text-primary font-bold" onClick={() => {
              if (window.confirm('¿Revertir este abono? Se recalcularán los abonos posteriores.')) void run(() => reverse(id))
            }}>Revertir abono</button>
          </div>
        })}
      </div>}
    </div>}
    <div className="flex flex-wrap gap-3 text-label-md font-bold text-primary">
      {o.remainingMinor > 0 && <button onClick={onPay}>{o.kind === 'receivable' ? 'Registrar cobro' : 'Abonar'}</button>}
      <button onClick={onEdit}>Editar cuotas</button>
      {last && <button onClick={() => {
        if (window.confirm('¿Revertir el último abono o declaración de incobrable?')) void run(() => reverse(last.operationId))
      }}>Revertir último abono</button>}
      {o.kind === 'receivable' && o.remainingMinor > 0 && <button onClick={() => {
        if (window.confirm('¿Declarar incobrable todo el saldo pendiente?')) void run(() => writeOff(o.id, crypto.randomUUID(), todayISO(),
          { usd: rates.exchangeRate, usdt: rates.usdtRate, eur: rates.eurRate }))
      }}>Declarar incobrable</button>}
    </div>
    {error && <p role="alert" className="text-error">{error}</p>}
  </div>
}
