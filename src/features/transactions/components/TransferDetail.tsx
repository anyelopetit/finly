import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDataStore } from '@/store/dataStore'
import { useCurrencyStore, usePrivacyStore, useUIStore } from '@/store'
import { formatCurrency } from '@/lib/calculations'
import { calculateAccountPositions } from '@/lib/accounts'
import { ConfirmActionDialog } from '@/components/common/ConfirmActionDialog'
import { HumanDateInput } from '@/components/common/HumanDateInput'
import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import { readMoneyField, MONEY_HINT, moneyFieldMinor } from '@/lib/money'
import type { CreateTransferInput, Transfer } from '@/types'

export function TransferDetail({ transfer }: { transfer: Transfer }) {
  const navigate = useNavigate()
  const { accounts, transactions, editTransfer, unlinkTransfer, deleteTransfer, transitionTransfer } = useDataStore()
  const showNotice = useUIStore((s) => s.showNotice)
  const eurRate = useCurrencyStore((s) => s.eurRate)
  const hidden = usePrivacyStore((s) => s.isHidden)
  const [editing, setEditing] = useState(false)
  const [step, setStep] = useState(1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirmation, setConfirmation] = useState<'unlink' | 'delete' | 'revert' | null>(null)
  const transit = transfer.transit_state ?? 'completed'
  const gross = transfer.amount_out + (transfer.fx_spread_minor ?? 0) + transfer.fee_amount
  const [form, setForm] = useState({
    from: transfer.from_account_id, to: transfer.to_account_id, gross: String(gross / 100),
    received: String(transfer.amount_in / 100), fee: String(transfer.fee_amount / 100),
    usd: String(transfer.exchange_rate), usdt: String(transfer.market_rate),
    eur: String(transfer.eur_rate ?? eurRate), date: transfer.date,
  })
  const from = accounts.find((a) => a.id === transfer.from_account_id)
  const to = accounts.find((a) => a.id === transfer.to_account_id)
  const afterDelete = calculateAccountPositions(accounts, transactions.filter((t) => t.transfer_id !== transfer.id))
  const deleteImpact = [from, to].filter((a) => a !== undefined).map((a) =>
    `${a.name} quedará con ${formatCurrency(afterDelete[a.id]?.availableBalance ?? 0, a.currency, hidden)} disponible`).join('. ')
  const run = async (action: () => Promise<void>, leave = true) => {
    if (busy) return
    setBusy(true); setError('')
    try { await action(); showNotice('Transferencia actualizada'); if (leave) navigate('/movimientos'); else setEditing(false) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo guardar la transferencia') }
    finally { setBusy(false) }
  }
  const save = () => {
    if (form.fee && readMoneyField(form.fee) === null) { setError(MONEY_HINT); return }
    const input: CreateTransferInput = {
      from_account_id: form.from, to_account_id: form.to, source_total: moneyFieldMinor(form.gross) / 100,
      amount: moneyFieldMinor(form.received) / 100, fee: moneyFieldMinor(form.fee) / 100, date: form.date,
      exchange_rate: Number(form.usd), market_rate: Number(form.usdt), eur_rate: Number(form.eur),
      exchange_rate_source: 'MANUAL', exchange_rate_date: form.date, note: transfer.note ?? undefined,
    }
    void run(() => editTransfer(transfer.id, input), false)
  }
  return <section className="space-y-4 rounded-3xl bg-surface-container-lowest p-5 shadow-card">
    <h2 className="text-title-large font-bold">Transferencia</h2>
    {transit !== 'completed' && <p className="text-sm font-semibold">
      {transit === 'initiated' ? 'Iniciada' : transit === 'debited_in_transit' ? 'En tránsito' : 'Revertida'}
    </p>}
    <p className="font-semibold">{from?.name ?? 'Origen'} → {to?.name ?? 'Destino'}</p>
    <div className="space-y-1 rounded-2xl bg-surface-container p-4 text-body-sm">
      <p className="font-bold">{transit === 'initiated' ? 'Total previsto de origen' : transit === 'failed_reverted' ? 'Total devuelto al origen' : 'Total que salió de tu cuenta'} {formatCurrency(gross, transfer.currency_out, hidden)}</p>
      <p>{transit === 'completed' ? 'Recibido' : transit === 'debited_in_transit' ? 'Por acreditar' : 'Destino previsto'} {formatCurrency(transfer.amount_in, transfer.currency_in, hidden)}</p>
      <p>Monto enviado {formatCurrency(transfer.amount_out, transfer.currency_out, hidden)}</p>
      <p>Diferencia por cambio de tasa {formatCurrency(transfer.fx_spread_minor ?? 0, transfer.currency_out, hidden)}</p>
      <p>Comisión {formatCurrency(transfer.fee_amount, transfer.currency_out, hidden)}</p>
      <p>Fecha {format(parseISO(transfer.date), 'd MMM yyyy', { locale: es })}</p>
      <details><summary className="cursor-pointer font-semibold">Ver tasas usadas</summary>
        <p>Tasas en VES · USD {transfer.exchange_rate} · USDT {transfer.market_rate} · EUR {transfer.eur_rate ?? 'Sin registro'}</p>
      </details>
    </div>
    {transit !== 'completed' ? <div className="flex flex-wrap gap-2">
      {transit === 'initiated' && <button disabled={busy} onClick={() => void run(() => transitionTransfer(transfer.id, 'debited_in_transit'), false)}
        className="min-h-12 rounded-xl bg-primary px-4 py-2 text-white">Confirmar salida</button>}
      {transit === 'debited_in_transit' && <>
        <button disabled={busy} onClick={() => void run(() => transitionTransfer(transfer.id, 'completed'), false)}
          className="min-h-12 rounded-xl bg-primary px-4 py-2 text-white">Confirmar llegada</button>
        <button disabled={busy} onClick={() => setConfirmation('revert')}
          className="min-h-12 rounded-xl border px-4 py-2">Devolver al origen</button>
      </>}
    </div> : editing ? <div className="space-y-3">
      <p className="font-bold">Paso {step} de 2 · {step === 1 ? 'Cuentas y montos' : 'Revisar transferencia'}</p>
      {step === 1 && <>
      {(['from', 'to'] as const).map((key) => <label key={key} className="block text-label-md font-semibold">
        {key === 'from' ? 'Cuenta de origen' : 'Cuenta de destino'}
        <select value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className="mt-1 block w-full rounded-xl border p-2">
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}
        </select>
      </label>)}
      {([['gross', 'Total que salió de tu cuenta'], ['received', 'Monto recibido']] as const).map(([key, label]) =>
        <label key={key} className="block text-label-md font-semibold">{label}
          <input inputMode="decimal" value={form[key]}
            onChange={(e) => setForm({ ...form, [key]: e.target.value })} className="mt-1 block w-full rounded-xl border p-3" />
        </label>)}
      {[form.gross, form.received].some((v) => v && readMoneyField(v) === null) && <p role="alert">{MONEY_HINT}</p>}
      <button disabled={form.from === form.to || !moneyFieldMinor(form.gross) || !moneyFieldMinor(form.received)}
        onClick={() => setStep(2)} className="min-h-12 rounded-xl bg-primary px-4 font-bold text-white disabled:opacity-50">Continuar</button>
      </>}
      {step === 2 && <>
      <label className="block font-semibold">Comisión
        <input inputMode="decimal" value={form.fee} onChange={(e) => setForm({ ...form, fee: e.target.value })}
          className="mt-1 block w-full rounded-xl border p-3" />
      </label>
      <HumanDateInput label="Fecha" value={form.date} onChange={(date) => setForm({ ...form, date })} required />
      <details><summary className="cursor-pointer font-semibold text-primary">Ajustar tasas</summary>
        {([['usd', 'USD en VES'], ['usdt', 'USDT en VES'], ['eur', 'EUR en VES']] as const).map(([key, label]) =>
          <label key={key} className="mt-2 block text-label-md font-semibold">{label}
            <input inputMode="decimal" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value.replace(',', '.') })}
              className="mt-1 block w-full rounded-xl border p-2" />
          </label>)}
      </details>
      <p className="rounded-xl bg-surface-container-low p-3 text-sm">
        Sale de {accounts.find((a) => a.id === form.from)?.name} {formatCurrency(moneyFieldMinor(form.gross), accounts.find((a) => a.id === form.from)?.currency ?? transfer.currency_out, hidden)}
        {' → '} entra en {accounts.find((a) => a.id === form.to)?.name} {formatCurrency(moneyFieldMinor(form.received), accounts.find((a) => a.id === form.to)?.currency ?? transfer.currency_in, hidden)}.
      </p>
      <button disabled={busy} onClick={save} className="min-h-12 rounded-xl bg-primary px-4 font-bold text-white">Guardar cambios</button>
      <button disabled={busy} onClick={() => setStep(1)} className="ml-2 text-primary">Atrás</button>
      </>}
      <button disabled={busy} onClick={() => setEditing(false)} className="ml-2 text-primary">Cancelar</button>
    </div> : <div className="flex flex-wrap gap-2">
      <button disabled={busy} onClick={() => { setStep(1); setEditing(true) }} className="min-h-12 rounded-xl bg-primary px-4 font-bold text-white">Editar</button>
      <details className="w-full">
      <summary className="min-h-12 cursor-pointer py-3 font-bold text-primary">Opciones</summary>
      <div className="flex flex-wrap gap-2">
      <button disabled={busy} onClick={() => setConfirmation('unlink')}
        className="min-h-12 rounded-xl border border-hairline px-4 py-2 text-primary">Desvincular</button>
      <button disabled={busy} onClick={() => setConfirmation('delete')}
        className="min-h-12 rounded-xl border border-hairline px-4 py-2 text-error">Eliminar</button>
      </div>
      </details>
    </div>}
    {confirmation && <ConfirmActionDialog
      title={confirmation === 'unlink' ? 'Desvincular transferencia' : confirmation === 'revert' ? 'Devolver al origen' : 'Eliminar transferencia'}
      description={confirmation === 'revert' ? `Se devolverán ${formatCurrency(gross, transfer.currency_out, hidden)} a ${from?.name ?? 'origen'}. No llegará dinero al destino.` :
        confirmation === 'unlink' ? 'Los dos movimientos volverán a ser independientes. Los saldos se conservarán.' :
        `Se eliminarán ambos movimientos. ${deleteImpact}.`}
      confirmLabel={confirmation === 'unlink' ? 'Desvincular' : confirmation === 'revert' ? 'Devolver al origen' : 'Eliminar transferencia'}
      onClose={() => setConfirmation(null)} onConfirm={async () => {
        if (confirmation === 'revert') await transitionTransfer(transfer.id, 'failed_reverted')
        else if (confirmation === 'unlink') await unlinkTransfer(transfer.id)
        else await deleteTransfer(transfer.id)
        showNotice(confirmation === 'revert' ? 'Dinero devuelto al origen' : confirmation === 'unlink' ? 'Transferencia desvinculada' : 'Transferencia eliminada')
        if (confirmation !== 'revert') navigate('/movimientos')
      }} />}
    {error && <p role="alert" className="text-error">{error}</p>}
  </section>
}
