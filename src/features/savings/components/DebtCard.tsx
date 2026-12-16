import { useState } from 'react'
import { formatCurrency, todayISO } from '@/lib/calculations'
import type { ObligationPosition } from '@/lib/obligations'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { Button } from '@/components/ui/Button'
import { useCurrencyStore, usePrivacyStore } from '@/store'
import { useDataStore } from '@/store/dataStore'
import { formatObligationDate } from './obligationDates'

interface Props {
  obligation: ObligationPosition
  onPay: () => void
  onEdit: () => void
}

const statusLabels = { paid: 'Cubierta', overdue: 'Vencida', partial: 'Parcial', planned: 'Prevista' }
const PAGE_SIZE = 5

export function DebtCard({ obligation: o, onPay, onEdit }: Props) {
  const { isHidden } = usePrivacyStore()
  const rates = useCurrencyStore()
  const reverse = useDataStore((s) => s.reverseObligationPayment)
  const writeOff = useDataStore((s) => s.writeOffObligation)
  const [error, setError] = useState('')
  const [expanded, setExpanded] = useState(false)
  const [options, setOptions] = useState(false)
  const [page, setPage] = useState(0)
  const [historyPage, setHistoryPage] = useState(0)
  const progress = o.paidMinor / o.expectedTotalMinor * 100
  const nextIndex = o.installments.findIndex((i) => i.remainingMinor > 0)
  const next = o.installments[nextIndex]
  const operations = [...new Set(o.events.map((e) => e.operationId))].reverse()
  const run = async (action: () => Promise<void>) => {
    setError('')
    setOptions(false)
    try { await action() } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo completar la operación') }
  }
  const money = (value: number) => formatCurrency(value, o.currency, isHidden)
  const reverseOperation = (id: string) => {
    const group = o.events.filter((e) => e.operationId === id)
    const message = group[0]?.legacy
      ? 'Este abono anterior no tiene movimiento de cuenta. Solo se ajustará la deuda. ¿Revertirlo?'
      : '¿Revertir este abono? Se recalcularán los abonos posteriores.'
    if (window.confirm(message)) void run(() => reverse(id))
  }
  return <div className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm space-y-3">
    <div className="flex justify-between gap-2 items-start">
      <div><h3 className="text-label-lg font-bold text-on-surface">{o.counterparty}</h3>
        <p className="text-body-sm text-on-surface-variant">{o.kind === 'receivable' ? 'Por cobrar' : 'Por pagar'}</p></div>
      <div className="text-right"><span className="text-label-lg font-bold text-on-surface">{money(o.remainingMinor)}</span>
        <p className="text-label-sm text-on-surface-variant">Pendiente</p></div>
    </div>
    <ProgressBar value={progress} barClassName="bg-secondary" />
    {next && <p className="text-body-sm text-on-surface-variant">
      Cuota {nextIndex + 1} · {next.dueDate ? `Vence ${formatObligationDate(next.dueDate)}` : 'Sin vencimiento'}
    </p>}
    <div className="flex flex-wrap items-center gap-3">
      {next && <Button size="sm" className="!text-white" onClick={onPay}>
        {o.kind === 'receivable' ? 'Registrar cobro' : `Abonar cuota ${nextIndex + 1}`}
      </Button>}
      <button className="text-primary text-label-md font-bold" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
        {expanded ? 'Ocultar cuotas' : 'Ver cuotas'} ({o.installments.length})
      </button>
      <button className="text-primary text-label-md font-bold" onClick={() => setOptions(!options)} aria-expanded={options}>
        Opciones
      </button>
    </div>
    {options && <div className="flex flex-wrap gap-3 bg-surface-container-low rounded-xl p-3 text-label-md font-bold text-primary">
      <button onClick={() => { setOptions(false); onEdit() }}>Editar cuotas</button>
      {operations.length > 0 && <button onClick={() => { setExpanded(true); setOptions(false); setHistoryPage(0) }}>Historial de abonos</button>}
      {o.kind === 'receivable' && o.remainingMinor > 0 && <button onClick={() => {
        if (window.confirm('¿Declarar incobrable todo el saldo pendiente?')) void run(() => writeOff(o.id, crypto.randomUUID(), todayISO(),
          { usd: rates.exchangeRate, usdt: rates.usdtRate, eur: rates.eurRate }))
      }}>Declarar incobrable</button>}
    </div>}
    {expanded && <div className="space-y-2">
      {o.installments.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((i, offset) => <div key={i.id} className="bg-surface-container-low rounded-xl p-3">
        <p className="font-semibold text-label-md">Cuota {page * PAGE_SIZE + offset + 1} · {statusLabels[i.status]}</p>
        <p className="text-body-sm text-on-surface-variant">{i.dueDate ? `Vence ${formatObligationDate(i.dueDate)}` : 'Sin vencimiento'} · {money(i.remainingMinor)} pendiente</p>
      </div>)}
      {o.installments.length > PAGE_SIZE && <div className="flex justify-between text-label-md">
        <button disabled={!page} onClick={() => setPage(page - 1)}>Anterior</button>
        <span>{page + 1} / {Math.ceil(o.installments.length / PAGE_SIZE)}</span>
        <button disabled={(page + 1) * PAGE_SIZE >= o.installments.length} onClick={() => setPage(page + 1)}>Siguiente</button>
      </div>}
      {operations.length > 0 && <div className="space-y-2">
        <p className="text-label-md font-bold">Historial de abonos</p>
        {operations.slice(historyPage * PAGE_SIZE, (historyPage + 1) * PAGE_SIZE).map((id) => {
          const group = o.events.filter((e) => e.operationId === id)
          return <div key={id} className="flex flex-wrap justify-between gap-2 text-body-sm">
            <span>{formatObligationDate(group[0].date)} · {money(group.reduce((sum, e) => sum + e.amountMinor, 0))}{group[0].legacy ? ' · Histórico' : ''}</span>
            <button className="text-primary font-bold" onClick={() => reverseOperation(id)}>Revertir abono</button>
          </div>
        })}
        {operations.length > PAGE_SIZE && <div className="flex justify-between text-label-md">
          <button disabled={!historyPage} onClick={() => setHistoryPage(historyPage - 1)}>Anterior</button>
          <span>{historyPage + 1} / {Math.ceil(operations.length / PAGE_SIZE)}</span>
          <button disabled={(historyPage + 1) * PAGE_SIZE >= operations.length} onClick={() => setHistoryPage(historyPage + 1)}>Siguiente</button>
        </div>}
      </div>}
    </div>}
    {error && <p role="alert" className="text-error">{error}</p>}
  </div>
}
