import { useMemo, useState } from 'react'
import { useDataStore } from '@/store/dataStore'
import { useCurrencyStore, usePrivacyStore, useUIStore } from '@/store'
import { linkTransfer } from '@/lib/transfers'
import { formatCurrency } from '@/lib/calculations'
import { readMoneyField, MONEY_HINT, moneyFieldMinor } from '@/lib/money'
import { useDialogFocus } from './useDialogFocus'
import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import type { LinkTransferOptions } from '@/types'

export function LinkTransferModal({ onClose }: { onClose: () => void }) {
  const { transactions, accounts, linkAsTransfer } = useDataStore()
  const { exchangeRate, usdtRate, eurRate } = useCurrencyStore()
  const hidden = usePrivacyStore((s) => s.isHidden)
  const showNotice = useUIStore((s) => s.showNotice)
  const form = useDialogFocus(onClose)
  const [step, setStep] = useState(1)
  const [outId, setOutId] = useState('')
  const [inId, setInId] = useState('')
  const [policy, setPolicy] = useState<LinkTransferOptions['policy']>('fx_spread')
  const [fee, setFee] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const eligible = transactions.filter((t) => t.settlement_status === 'settled' && !t.transfer_id && t.account_id)
  const outgoing = eligible.filter((t) => t.type === 'expense' && t.nature === 'consumption' &&
    !transactions.some((other) => other.linked_transaction_id === t.id))
  const incoming = eligible.filter((t) => t.type === 'income' && t.nature === 'earnings')
  const options = useMemo<LinkTransferOptions>(() => ({
    outTxId: outId, inTxId: inId, policy, feeMinor: moneyFieldMinor(fee),
    exchange_rate: transactions.find((t) => t.id === outId)?.exchange_rate ?? exchangeRate,
    market_rate: transactions.find((t) => t.id === outId)?.market_rate ?? usdtRate,
    eur_rate: transactions.find((t) => t.id === outId)?.eur_rate ?? eurRate,
  }), [outId, inId, policy, fee, transactions, exchangeRate, usdtRate, eurRate])
  const preview = useMemo(() => {
    if (!outId || !inId || (policy === 'custom_fee' && readMoneyField(fee) === null)) return null
    try { return linkTransfer(options, transactions, accounts, { usd: exchangeRate, usdt: usdtRate, eur: eurRate }).transfer }
    catch { return null }
  }, [options, policy, fee, transactions, accounts, exchangeRate, usdtRate, eurRate, outId, inId])
  const label = (id: string) => {
    const t = transactions.find((item) => item.id === id)!
    return `${accounts.find((a) => a.id === t.account_id)?.name} · ${formatCurrency(t.amount, t.currency, hidden)} · ${format(parseISO(t.date), 'd MMM yyyy', { locale: es })} · ${t.description ?? ''}`
  }
  return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4" onKeyDown={(e) => { if (e.key === 'Escape' && !saving) onClose() }}>
    <form ref={form} role="dialog" aria-modal="true" aria-labelledby="link-title" onSubmit={(e) => e.preventDefault()} className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-surface-container-lowest p-5 space-y-4">
      <h2 id="link-title" className="text-title-large font-bold">Conciliar transferencia</h2>
      <p className="font-bold text-primary">Paso {step} de 2 · {step === 1 ? 'Elegir movimientos' : 'Revisar diferencia'}</p>
      {step === 1 && <>
      <p className="text-body-sm text-on-surface-variant">Elige la salida y la entrada. Los saldos se conservarán.</p>
      {([['Salida', outId, setOutId, outgoing], ['Entrada', inId, setInId, incoming]] as const).map(([name, value, setter, items]) =>
        <label key={name} className="block space-y-1 text-label-md font-semibold">
          {name}
          <select value={value} onChange={(e) => { setter(e.target.value); setError('') }}
            className="block w-full rounded-xl border border-hairline bg-white p-3 text-body-sm">
            <option value="">Seleccionar {name.toLowerCase()}</option>
            {items.map((t) => <option key={t.id} value={t.id}>{label(t.id)}</option>)}
          </select>
        </label>)}
      <button type="button" disabled={!outId || !inId} onClick={() => setStep(2)}
        className="min-h-12 rounded-xl bg-primary px-4 font-bold text-white disabled:opacity-50">Continuar</button>
      <button type="button" onClick={onClose} className="min-h-12 px-4 font-bold text-primary">Cancelar</button>
      </>}
      {step === 2 && <>
      <label className="block space-y-1 text-label-md font-semibold">¿Cómo se explica la diferencia?
        <select value={policy} onChange={(e) => setPolicy(e.target.value as LinkTransferOptions['policy'])}
          className="block w-full rounded-xl border border-hairline bg-white p-3 text-body-sm">
          <option value="fx_spread">Diferencia por cambio de tasa</option>
          <option value="full_fee">Toda la diferencia es comisión</option>
          <option value="custom_fee">Comisión personalizada</option>
        </select>
      </label>
      {policy === 'custom_fee' && <label className="block text-label-md font-semibold">Comisión en moneda de origen
        <input inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)}
          className="mt-1 block w-full rounded-xl border border-hairline p-3" />
      </label>}
      {preview && <div className="rounded-2xl bg-surface-container p-3 text-body-sm space-y-1">
        <p>Entra en {accounts.find((a) => a.id === preview.to_account_id)?.name} {formatCurrency(preview.amount_in, preview.currency_in, hidden)}</p>
        <p>Monto enviado {formatCurrency(preview.amount_out, preview.currency_out, hidden)}</p>
        <p>Diferencia por cambio de tasa {formatCurrency(preview.fx_spread_minor ?? 0, preview.currency_out, hidden)}</p>
        <p>Comisión {formatCurrency(preview.fee_amount, preview.currency_out, hidden)}</p>
        <p className="font-bold">Sale de {accounts.find((a) => a.id === preview.from_account_id)?.name} {formatCurrency(preview.amount_out + (preview.fx_spread_minor ?? 0) + preview.fee_amount, preview.currency_out, hidden)}</p>
      </div>}
      {!preview && <p role="alert" className="text-sm text-error">{policy === 'custom_fee' && readMoneyField(fee) === null ? MONEY_HINT : 'Revisa que sean cuentas distintas y que la diferencia sea válida.'}</p>}
      {error && <p role="alert" className="text-error">{error}</p>}
      <div className="flex gap-2">
        <button type="button" disabled={!preview || saving} className="rounded-xl bg-primary px-4 py-2 font-bold text-white disabled:opacity-50" onClick={async () => {
          setSaving(true)
          try { await linkAsTransfer(options); showNotice('Transferencia vinculada'); onClose() }
          catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo vincular') }
          finally { setSaving(false) }
        }}>Confirmar vínculo</button>
        <button type="button" disabled={saving} className="rounded-xl px-4 py-2 text-primary" onClick={onClose}>Cancelar</button>
      </div>
      <button type="button" onClick={() => setStep(1)} className="min-h-12 font-bold text-primary">Atrás</button>
      </>}
    </form>
  </div>
}
