import { useState } from 'react'
import { formatCurrency, todayISO } from '@/lib/calculations'
import type { ObligationPosition } from '@/lib/obligations'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { Button } from '@/components/ui/Button'
import { useCurrencyStore, usePrivacyStore, useUIStore } from '@/store'
import { useDataStore } from '@/store/dataStore'
import { formatObligationDate } from './obligationDates'
import { ConfirmActionDialog } from '@/components/common/ConfirmActionDialog'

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
  const transactions = useDataStore((s) => s.transactions)
  const accounts = useDataStore((s) => s.accounts)
  const showNotice = useUIStore((s) => s.showNotice)
  const [confirmation, setConfirmation] = useState<{ kind: 'reverse'; id: string } | { kind: 'writeoff' } | null>(null)
  const [expanded, setExpanded] = useState(false)
  const [options, setOptions] = useState(false)
  const [page, setPage] = useState(0)
  const [historyPage, setHistoryPage] = useState(0)
  const loss = o.events.filter((e) => e.type === 'write_off').reduce((sum, e) => sum + e.amountMinor, 0)
  const progress = (o.paidMinor - loss) / o.expectedTotalMinor * 100
  const status = o.remainingMinor > 0 ? 'Pendiente' : loss > 0
    ? loss === o.expectedTotalMinor ? 'Dado por perdido' : 'Cobrado en parte · resto perdido'
    : o.kind === 'receivable' ? 'Cobrado' : 'Pagado'
  const nextIndex = o.installments.findIndex((i) => i.remainingMinor > 0)
  const next = o.installments[nextIndex]
  const operations = [...new Set(o.events.map((e) => e.operationId))].reverse()
  const money = (value: number) => formatCurrency(value, o.currency, isHidden)
  const reverseImpact = confirmation?.kind === 'reverse' ? o.events
    .filter((e) => e.operationId === confirmation.id && e.transactionId)
    .map((e) => transactions.find((t) => t.id === e.transactionId))
    .filter((t) => t !== undefined)
    .map((t) => `${formatCurrency(t.amount, t.currency, isHidden)} en ${accounts.find((a) => a.id === t.account_id)?.name ?? 'la cuenta'}`)
    .join(' y ') : ''
  return <div className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm space-y-3">
    <div className="flex justify-between gap-2 items-start">
      <div><h3 className="text-label-lg font-bold text-on-surface">{o.counterparty}</h3>
        <p className="text-body-sm text-on-surface-variant">{o.remainingMinor > 0 ? o.kind === 'receivable' ? 'Te debe' : 'Debes' : 'Cerrada'}</p></div>
      <div className="text-right"><span className="text-label-lg font-bold text-on-surface">{money(o.remainingMinor)}</span>
        <p className="text-label-sm text-on-surface-variant">{status}</p></div>
    </div>
    {!isHidden && !loss && <ProgressBar value={progress} barClassName="bg-secondary" />}
    {next && <p className="text-body-sm text-on-surface-variant">
      Cuota {nextIndex + 1} · {money(next.remainingMinor)} · {next.dueDate ? `Vence ${formatObligationDate(next.dueDate)}` : 'Sin vencimiento'}
    </p>}
    <div className="flex flex-wrap items-center gap-3">
      {next && <Button size="sm" className="!text-white" onClick={onPay}>
        {o.kind === 'receivable' ? 'Registrar cobro' : `Abonar cuota ${nextIndex + 1}`}
      </Button>}
      <button className="min-h-12 px-3 text-primary text-label-md font-bold" onClick={() => setOptions(!options)} aria-expanded={options}>
        Opciones
      </button>
    </div>
    {options && <div className="flex flex-wrap gap-3 bg-surface-container-low rounded-xl p-3 text-label-md font-bold text-primary">
      <button className="min-h-12" onClick={() => { setExpanded(!expanded); setOptions(false) }} aria-expanded={expanded}>
        {expanded ? 'Ocultar cuotas' : 'Ver cuotas'} ({o.installments.length})
      </button>
      <button onClick={() => { setOptions(false); onEdit() }}>Editar cuotas</button>
      {operations.length > 0 && <button onClick={() => { setExpanded(true); setOptions(false); setHistoryPage(0) }}>Historial de abonos</button>}
      {o.kind === 'receivable' && o.remainingMinor > 0 && <button onClick={() => setConfirmation({ kind: 'writeoff' })}>Dar por perdido (no me lo van a pagar)</button>}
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
            <button className="text-primary font-bold" onClick={() => setConfirmation({ kind: 'reverse', id })}>
              {group[0].type === 'write_off' ? 'Deshacer pérdida' : 'Deshacer abono'}
            </button>
          </div>
        })}
        {operations.length > PAGE_SIZE && <div className="flex justify-between text-label-md">
          <button disabled={!historyPage} onClick={() => setHistoryPage(historyPage - 1)}>Anterior</button>
          <span>{historyPage + 1} / {Math.ceil(operations.length / PAGE_SIZE)}</span>
          <button disabled={(historyPage + 1) * PAGE_SIZE >= operations.length} onClick={() => setHistoryPage(historyPage + 1)}>Siguiente</button>
        </div>}
      </div>}
    </div>}
    {confirmation && <ConfirmActionDialog
      title={confirmation.kind === 'writeoff' ? 'Dar por perdido' : 'Deshacer operación'}
      description={confirmation.kind === 'writeoff' ? `Dejarás de esperar ${money(o.remainingMinor)} de ${o.counterparty}. El saldo de tus cuentas no cambiará.` :
        o.events.find((e) => e.operationId === confirmation.id)?.legacy
          ? 'Este abono anterior no tiene movimiento de cuenta. Solo cambiará el monto pendiente.'
          : `Se deshará el movimiento de ${reverseImpact || 'la cuenta'}. El monto pendiente y los abonos posteriores se volverán a calcular.`}
      confirmLabel={confirmation.kind === 'writeoff' ? 'Dar por perdido' : 'Deshacer'}
      onClose={() => setConfirmation(null)} onConfirm={async () => {
        if (confirmation.kind === 'reverse') await reverse(confirmation.id)
        else await writeOff(o.id, crypto.randomUUID(), todayISO(), { usd: rates.exchangeRate, usdt: rates.usdtRate, eur: rates.eurRate })
        setOptions(false)
        showNotice('Deuda actualizada')
      }} />}
  </div>
}
