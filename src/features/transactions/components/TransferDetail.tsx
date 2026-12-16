import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDataStore } from '@/store/dataStore'
import { useCurrencyStore, usePrivacyStore } from '@/store'
import { formatCurrency } from '@/lib/calculations'
import type { CreateTransferInput, Transfer } from '@/types'

export function TransferDetail({ transfer }: { transfer: Transfer }) {
  const navigate = useNavigate()
  const { accounts, editTransfer, unlinkTransfer, deleteTransfer, transitionTransfer } = useDataStore()
  const eurRate = useCurrencyStore((s) => s.eurRate)
  const hidden = usePrivacyStore((s) => s.isHidden)
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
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
  const run = async (action: () => Promise<void>, leave = true) => {
    if (busy) return
    setBusy(true); setError('')
    try { await action(); if (leave) navigate('/movimientos'); else setEditing(false) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo guardar la transferencia') }
    finally { setBusy(false) }
  }
  const save = () => {
    const input: CreateTransferInput = {
      from_account_id: form.from, to_account_id: form.to, source_total: Number(form.gross),
      amount: Number(form.received), fee: Number(form.fee), date: form.date,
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
      <p>{transit === 'initiated' ? 'Débito previsto' : transit === 'failed_reverted' ? 'Débito revertido' : 'Débito bruto'} {formatCurrency(gross, transfer.currency_out, hidden)}</p>
      <p>{transit === 'completed' ? 'Recibido' : transit === 'debited_in_transit' ? 'Por acreditar' : 'Destino previsto'} {formatCurrency(transfer.amount_in, transfer.currency_in, hidden)}</p>
      <p>Capital {formatCurrency(transfer.amount_out, transfer.currency_out, hidden)}</p>
      <p>Brecha {formatCurrency(transfer.fx_spread_minor ?? 0, transfer.currency_out, hidden)}</p>
      <p>Comisión {formatCurrency(transfer.fee_amount, transfer.currency_out, hidden)}</p>
      <p>Fecha {transfer.date}</p>
      <p>Tasas en VES · USD {transfer.exchange_rate} · USDT {transfer.market_rate} · EUR {transfer.eur_rate ?? 'Sin registro'}</p>
    </div>
    {transit !== 'completed' ? <div className="flex flex-wrap gap-2">
      {transit === 'initiated' && <button disabled={busy} onClick={() => void run(() => transitionTransfer(transfer.id, 'debited_in_transit'), false)}
        className="rounded-xl bg-primary px-4 py-2 text-white">Confirmar débito</button>}
      {transit === 'debited_in_transit' && <>
        <button disabled={busy} onClick={() => void run(() => transitionTransfer(transfer.id, 'completed'), false)}
          className="rounded-xl bg-primary px-4 py-2 text-white">Confirmar acreditación</button>
        <button disabled={busy} onClick={() => void run(() => transitionTransfer(transfer.id, 'failed_reverted'), false)}
          className="rounded-xl border px-4 py-2">Revertir tránsito</button>
      </>}
    </div> : editing ? <div className="space-y-3">
      {(['from', 'to'] as const).map((key) => <label key={key} className="block text-label-md font-semibold">
        {key === 'from' ? 'Cuenta de origen' : 'Cuenta de destino'}
        <select value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className="mt-1 block w-full rounded-xl border p-2">
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}
        </select>
      </label>)}
      {([['gross', 'Débito bruto'], ['received', 'Monto recibido'], ['fee', 'Comisión'], ['usd', 'USD en VES'],
        ['usdt', 'USDT en VES'], ['eur', 'EUR en VES'], ['date', 'Fecha']] as const).map(([key, label]) =>
        <label key={key} className="block text-label-md font-semibold">{label}
          <input type={key === 'date' ? 'date' : 'number'} min="0" step="any" value={form[key]}
            onChange={(e) => setForm({ ...form, [key]: e.target.value })} className="mt-1 block w-full rounded-xl border p-2" />
        </label>)}
      <button disabled={busy} onClick={save} className="rounded-xl bg-primary px-4 py-2 font-bold text-white">Guardar cambios</button>
      <button disabled={busy} onClick={() => setEditing(false)} className="ml-2 text-primary">Cancelar</button>
    </div> : <div className="flex flex-wrap gap-2">
      <button disabled={busy} onClick={() => setEditing(true)} className="rounded-xl bg-primary px-4 py-2 font-bold text-white">Editar</button>
      <button disabled={busy} onClick={() => {
        const message = transfer.original_transactions
          ? '¿Desvincular y restaurar los dos movimientos tal como estaban antes de conciliarlos?'
          : '¿Desvincular y conservar los dos movimientos independientes?'
        if (window.confirm(message)) void run(() => unlinkTransfer(transfer.id))
      }}
        className="rounded-xl border border-hairline px-4 py-2 text-primary">Desvincular</button>
      <button disabled={busy} onClick={() => { if (window.confirm('¿Eliminar la transferencia y sus dos movimientos?')) void run(() => deleteTransfer(transfer.id)) }}
        className="rounded-xl border border-hairline px-4 py-2 text-error">Eliminar</button>
    </div>}
    {error && <p role="alert" className="text-error">{error}</p>}
  </section>
}
