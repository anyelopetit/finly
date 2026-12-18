import { useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useDataStore } from '@/store/dataStore'
import { formatCurrency, todayISO } from '@/lib/calculations'
import { fromMinor, readMoneyField, MONEY_HINT, moneyFieldMinor } from '@/lib/money'
import { useUIStore } from '@/store'
import { HumanDateInput } from '@/components/common/HumanDateInput'
import { splitInstallments, type ObligationPosition } from '@/lib/obligations'
import type { Currency } from '@/types'
import { ObligationDialog, selectClass } from './ObligationDialog'
import { installmentDate } from './obligationDates'

interface Props {
  onClose: () => void
  activeCurrency: Currency
  obligation?: ObligationPosition
}
type Draft = { id: string; amount: string; date: string; paid: number }
const PAGE_SIZE = 4

export function NewDebtModal({ onClose, activeCurrency, obligation }: Props) {
  const create = useDataStore((s) => s.createObligation)
  const update = useDataStore((s) => s.updateObligationSchedule)
  const showNotice = useUIStore((s) => s.showNotice)
  const [step, setStep] = useState(obligation ? 2 : 1)
  const requestId = useRef(crypto.randomUUID())
  const [name, setName] = useState(obligation?.counterparty ?? '')
  const [receivable, setReceivable] = useState(obligation?.kind === 'receivable')
  const [currency, setCurrency] = useState<Currency>(obligation?.currency ?? activeCurrency)
  const [principal, setPrincipal] = useState(obligation ? String(fromMinor(obligation.principalMinor)) : '')
  const [hasInterest, setHasInterest] = useState(false)
  const [interest, setInterest] = useState('')
  const [inInstallments, setInInstallments] = useState((obligation?.installments.length ?? 1) > 1)
  const [count, setCount] = useState(String(obligation?.installments.length ?? 1))
  const [frequency, setFrequency] = useState<'monthly' | 'fortnightly'>('monthly')
  const [start, setStart] = useState(obligation?.installments[0]?.dueDate ?? '')
  const [custom, setCustom] = useState(Boolean(obligation))
  const [page, setPage] = useState(0)
  const [rows, setRows] = useState<Draft[]>(obligation
    ? obligation.installments.map((i) => ({ id: i.id, amount: String(fromMinor(i.amountMinor)), date: i.dueDate ?? '', paid: i.paidMinor }))
    : [{ id: 'i1', amount: '', date: '', paid: 0 }])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const total = obligation?.expectedTotalMinor ?? (moneyFieldMinor(principal) + (hasInterest ? moneyFieldMinor(interest) : 0))
  const sum = rows.reduce((n, row) => n + moneyFieldMinor(row.amount), 0)
  const valid = total > 0 && sum === total && rows.every((r) => moneyFieldMinor(r.amount) > 0 && moneyFieldMinor(r.amount) >= r.paid) &&
    (!hasInterest || moneyFieldMinor(interest) > 0)

  const rebuild = (nextTotal: number, nextCount: number, generate = false, firstDate = start) => {
    if (!Number.isInteger(nextCount) || nextCount < 1 || nextCount > 360) return
    if (rows.some((r, index) => r.paid > 0 && index >= nextCount)) {
      setError('Las cuotas con abonos deben conservarse')
      return
    }
    const protectedTotal = rows.filter((r) => r.paid > 0).reduce((n, r) => n + moneyFieldMinor(r.amount), 0)
    const freeCount = nextCount - rows.slice(0, nextCount).filter((r) => r.paid > 0).length
    let amounts: number[] = []
    if (nextTotal > 0) {
      try {
        if (freeCount) amounts = splitInstallments(nextTotal - protectedTotal, freeCount)
        else if (nextTotal !== protectedTotal) throw new Error()
      } catch {
        setError('El total debe cubrir las cuotas con abonos y las cuotas restantes')
        return
      }
    }
    let free = 0
    setRows(Array.from({ length: nextCount }, (_, index) => {
      const previous = rows[index]
      const amount = previous?.paid ? previous.amount : String(fromMinor(amounts[free++] ?? 0))
      return { id: previous?.id ?? `i${index + 1}`, paid: previous?.paid ?? 0,
        amount: nextTotal ? amount : '', date: generate ? installmentDate(firstDate, index, frequency) : previous?.date ?? '' }
    }))
    setPage(0)
    setError('')
  }
  const generateDates = (first: string, interval = frequency) => {
    setStart(first)
    setRows((previous) => previous.map((row, index) => ({ ...row, date: installmentDate(first, index, interval) })))
  }
  const changeRow = (index: number, field: 'amount' | 'date', value: string) =>
    setRows((previous) => previous.map((row, i) => i === index ? { ...row, [field]: value } : row))
  const changeCount = (value: string) => {
    setCount(value)
    const n = Number(value)
    if (n >= (obligation ? 1 : 2)) rebuild(total, n, !obligation && Boolean(start))
  }
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (step === 1) {
      if (!name.trim() || moneyFieldMinor(principal) <= 0) { setError('Escribe un nombre y un monto mayor a cero'); return }
      setError('')
      setStep(2)
      return
    }
    if (!valid || ((inInstallments || Boolean(obligation)) && Number(count) !== rows.length)) return
    setError('')
    setBusy(true)
    try {
      const installments = rows.map((r) => ({ amountMinor: moneyFieldMinor(r.amount), dueDate: r.date || null }))
      if (obligation) {
        await update(obligation.id, installments.map((i, index) => ({
          ...i, id: obligation.installments.find((old) => old.id === rows[index].id)?.id ?? `${obligation.id}-${requestId.current}-${index}`,
        })), requestId.current)
      } else {
        await create({ requestId: requestId.current, kind: receivable ? 'receivable' : 'payable',
          counterparty: name, currency, principalMinor: moneyFieldMinor(principal), expectedTotalMinor: total, installments })
      }
      showNotice(obligation ? 'Cuotas actualizadas' : receivable ? 'Préstamo guardado' : 'Deuda guardada')
      onClose()
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo guardar') }
    finally { setBusy(false) }
  }
  const choosePlan = (multiple: boolean) => {
    setInInstallments(multiple)
    setCount(multiple ? '3' : '1')
    const first = multiple ? start || todayISO() : start
    setStart(first)
    rebuild(total, multiple ? 3 : 1, multiple, first)
    setCustom(false)
  }
  const visible = rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
  return <ObligationDialog title={obligation ? 'Editar cuotas' : receivable ? 'Registrar préstamo' : 'Registrar deuda'} onClose={onClose}>
    <form onSubmit={submit} className="space-y-3">
      {!obligation && <p className="font-bold text-primary">Paso {step} de 2 · {step === 1 ? 'Datos de la deuda' : 'Cómo se paga'}</p>}
      {!obligation && step === 1 && <>
        <fieldset className="space-y-2">
          <legend className="text-label-md font-semibold">¿Debes dinero o te deben?</legend>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" fullWidth className={`min-w-0 px-2 ${!receivable ? '!text-white' : ''}`} variant={!receivable ? 'primary' : 'outline'} aria-pressed={!receivable} onClick={() => setReceivable(false)}>Debo</Button>
            <Button type="button" fullWidth className={`min-w-0 px-2 ${receivable ? '!text-white' : ''}`} variant={receivable ? 'primary' : 'outline'} aria-pressed={receivable} onClick={() => setReceivable(true)}>Me deben</Button>
          </div>
        </fieldset>
        <Input label={receivable ? '¿Quién te debe?' : '¿A quién le debes?'} placeholder="Ej. Marta"  required value={name} onChange={(e) => setName(e.target.value)} />
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(5rem,0.45fr)] gap-2 items-end">
          <Input label="Monto" inputMode="decimal" required value={principal} onChange={(e) => {
            const value = e.target.value
            setPrincipal(value)
            rebuild(moneyFieldMinor(value) + (hasInterest ? moneyFieldMinor(interest) : 0), inInstallments ? Number(count) : 1)
          }} />
          <label className="text-label-md font-semibold">Moneda
            <select className={selectClass} value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
              {(['USD', 'VES', 'USDT', 'EUR'] as const).map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
        </div>
      </>}
      {step === 2 && <>
      {!obligation && <>
        <label className="flex gap-2 items-center text-label-md font-semibold">
          <input type="checkbox" checked={hasInterest} onChange={(e) => {
            setHasInterest(e.target.checked)
            rebuild(moneyFieldMinor(principal) + (e.target.checked ? moneyFieldMinor(interest) : 0), inInstallments ? Number(count) : 1)
          }} /> ¿Tiene intereses?
        </label>
        {hasInterest && <Input label="Intereses previstos" inputMode="decimal" required value={interest} onChange={(e) => {
          const value = e.target.value
          setInterest(value)
          rebuild(moneyFieldMinor(principal) + moneyFieldMinor(value), inInstallments ? Number(count) : 1)
        }} />}
        <fieldset className="space-y-2">
          <legend className="text-label-md font-semibold">¿Cómo se paga?</legend>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" fullWidth className={`min-w-0 px-2 ${!inInstallments ? '!text-white' : ''}`} variant={!inInstallments ? 'primary' : 'outline'} aria-pressed={!inInstallments} onClick={() => choosePlan(false)}>Un pago</Button>
            <Button type="button" fullWidth className={`min-w-0 px-2 ${inInstallments ? '!text-white' : ''}`} variant={inInstallments ? 'primary' : 'outline'} aria-pressed={inInstallments} onClick={() => choosePlan(true)}>En cuotas</Button>
          </div>
        </fieldset>
      </>}
      {(inInstallments || obligation) && <Input label="Cantidad de cuotas" type="number" min={!obligation && inInstallments ? 2 : 1} max="360" step="1" required value={count} onChange={(e) => changeCount(e.target.value)} />}
      {!obligation && <HumanDateInput label={inInstallments ? 'Primer vencimiento (opcional)' : 'Vencimiento (opcional)'} value={start} onChange={(value) => {
        setStart(value)
        if (inInstallments) generateDates(value)
        else changeRow(0, 'date', value)
      }} />}
      {inInstallments && <div className="space-y-2">
        <label className="block text-label-md font-semibold">Frecuencia
          <select className={selectClass} value={frequency} onChange={(e) => {
            const next = e.target.value as typeof frequency
            setFrequency(next)
            generateDates(start || todayISO(), next)
          }}>
            <option value="monthly">Mensual</option><option value="fortnightly">Quincenal</option>
          </select>
        </label>
        {obligation && <HumanDateInput label="Primer vencimiento" value={start} onChange={generateDates} />}
      </div>}
      {(inInstallments || obligation) && <button type="button" className="text-primary text-label-md font-bold" onClick={() => setCustom(!custom)}>
        {custom ? 'Ocultar detalle de cuotas' : 'Ajustar cada cuota'}
      </button>}
      {custom && <div className="space-y-3">
        {visible.map((row, offset) => {
          const index = page * PAGE_SIZE + offset
          return <div key={row.id} className="rounded-xl bg-surface-container-low p-3 space-y-2">
            <p className="text-label-md font-bold">Cuota {index + 1}{row.paid > 0 ? ' · Con abonos' : ''}</p>
            {row.paid > 0 && <p className="text-body-sm">Abonado: {formatCurrency(row.paid, currency)}</p>}
            <Input label={`Monto cuota ${index + 1}`} inputMode="decimal" required value={row.amount}
              onChange={(e) => changeRow(index, 'amount', e.target.value)} />
            <HumanDateInput label={`Vencimiento cuota ${index + 1}`} value={row.date} onChange={(value) => changeRow(index, 'date', value)} />
          </div>
        })}
        {rows.length > PAGE_SIZE && <div className="flex justify-between items-center text-label-md">
          <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>Anterior</button>
          <span>{page + 1} / {Math.ceil(rows.length / PAGE_SIZE)}</span>
          <button type="button" disabled={(page + 1) * PAGE_SIZE >= rows.length} onClick={() => setPage(page + 1)}>Siguiente</button>
        </div>}
        <button type="button" className="text-primary text-label-md font-bold" onClick={() => rebuild(total, rows.length)}>Redistribuir cuotas</button>
      </div>}
      {total > 0 && <p className={sum === total ? 'text-body-sm text-on-surface-variant' : 'text-body-sm text-error'} aria-live="polite">
        Calendario: {formatCurrency(sum, currency)} de {formatCurrency(total, currency)}
      </p>}
      </>}
      {([principal, ...(hasInterest ? [interest] : []), ...rows.map((r) => r.amount)].some((v) => v && readMoneyField(v) === null)) &&
        <p role="alert" className="text-error">{MONEY_HINT}</p>}
      {error && <p role="alert" className="text-error">{error}</p>}
      <div className="sticky bottom-0 bg-surface-container-lowest py-2 grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" fullWidth className="min-w-0 px-2" onClick={() => step === 2 && !obligation ? setStep(1) : onClose()}>
          {step === 2 && !obligation ? 'Atrás' : 'Cancelar'}
        </Button>
        <Button type="submit" fullWidth className="!text-white min-w-0 px-2" disabled={busy || (step === 2 && (!valid || ((inInstallments || Boolean(obligation)) && Number(count) !== rows.length)))}>
          {step === 1 ? 'Continuar' : obligation ? 'Guardar cuotas' : receivable ? 'Guardar préstamo' : 'Guardar deuda'}
        </Button>
      </div>
    </form>
  </ObligationDialog>
}
