import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { parseQuickLog, type QuickNature, type QuickSelection } from '@/lib/quickLogParser'
import { formatMinorMoney, readMoneyField, MONEY_HINT, moneyFieldMinor } from '@/lib/money'
import type { Account, Currency } from '@/types'

const natureLabels: Record<QuickNature, string> = {
  consumption: 'Gasto', earnings: 'Ingreso', internal_transfer: 'Transferencia',
  receivable_principal: 'Préstamo que hice', payable_principal: 'Préstamo que recibí',
}
const currencyLabels: Currency[] = ['USD', 'VES', 'USDT', 'EUR']

interface Props {
  accounts: Account[]
  activeAccountId: string
  onApply: (selection: Required<Pick<QuickSelection, 'amount' | 'currency' | 'account' | 'nature'>> & QuickSelection, description: string) => void
  onClose: () => void
}

export function QuickLog({ accounts, activeAccountId, onApply, onClose }: Props) {
  const [phrase, setPhrase] = useState('')
  const [manual, setManual] = useState<QuickSelection>({})
  const [manualAmountText, setManualAmountText] = useState<string | null>(null)
  const parsed = useMemo(() => parseQuickLog(phrase, { accounts, activeAccountId, manual }), [phrase, accounts, activeAccountId, manual])
  const update = <K extends keyof QuickSelection>(key: K, value: QuickSelection[K]) =>
    setManual((current) => ({ ...current, [key]: value }))
  const needs = (field: string) => parsed.ambiguities.some((item) => item.field === field && item.requiresConfirmation)
  const fieldClass = (field: string) => 'min-h-12 w-full rounded-xl border px-3 text-sm text-on-surface ' +
    (needs(field) ? 'border-primary bg-primary/5' : 'border-hairline bg-white')
  const debt = parsed.nature === 'receivable_principal' || parsed.nature === 'payable_principal'
  const target = accounts.find((a) => a.id === parsed.targetAccount)
  const mismatch = parsed.nature === 'internal_transfer' && !needs('currency') && target && parsed.currency && target.currency !== parsed.currency
  const ready = Boolean((manualAmountText === null || moneyFieldMinor(manualAmountText) > 0) && phrase.trim() && parsed.amount && parsed.currency && parsed.account && parsed.nature &&
    !debt && !mismatch && (parsed.nature !== 'internal_transfer' || (target && target.id !== parsed.account)) &&
    !parsed.ambiguities.some((item) => item.requiresConfirmation))

  return <section aria-label="Registro rápido por texto" className="mt-3 space-y-3 rounded-2xl bg-surface-container-low p-3">
    <label className="block text-sm font-bold text-on-surface">
      Describe el movimiento
      <input autoFocus value={phrase} onChange={(e) => setPhrase(e.target.value)}
        placeholder="Ej. Mercado 8,50 USD" className="mt-1 min-h-12 w-full rounded-xl border border-hairline bg-white px-3 text-base" />
    </label>
    {phrase.trim() && <>
      {parsed.ambiguities.map((item) => <div key={item.field} className="text-sm font-semibold text-primary">
        <p>{item.reason}</p>
        {(item.field === 'account' || item.field === 'targetAccount' || item.field === 'currency' || item.field === 'nature') &&
          <div className="mt-2 flex flex-wrap gap-2">{item.alternatives.map((value) => {
            const label = item.field === 'account' || item.field === 'targetAccount'
              ? accounts.find((a) => a.id === value)?.name ?? value
              : item.field === 'nature' ? natureLabels[value as QuickNature] : value
            return <button key={value} type="button" className="min-h-12 rounded-xl border border-primary bg-white px-3"
              onClick={() => {
                if (item.field === 'account') update('account', value)
                else if (item.field === 'targetAccount') update('targetAccount', value)
                else if (item.field === 'currency') update('currency', value as Currency)
                else if (item.field === 'nature') update('nature', value as QuickNature)
              }}>{label}</button>
          })}</div>}
        {(item.field === 'amount' || item.field === 'quantity_vs_total') && (item.alternatives.length ?
          <div className="mt-2 flex flex-wrap gap-2">{item.alternatives.filter(Boolean).map((value, index) =>
            <button key={index} type="button" onClick={() => update('amount', Number(value))}
              className="min-h-12 rounded-xl border border-primary bg-white px-3">{formatMinorMoney(Number(value))}</button>)}</div> : null)}
      </div>)}
      {(manualAmountText !== null || parsed.ambiguities.some((item) => item.field === 'amount' && !item.alternatives.length)) &&
        <input aria-label="Monto total" inputMode="decimal" placeholder="Monto total" value={manualAmountText ?? ''} className={fieldClass('amount')}
          onChange={(e) => {
            const value = e.target.value
            setManualAmountText(value)
            update('amount', moneyFieldMinor(value))
          }} />}
      {manualAmountText && readMoneyField(manualAmountText) === null && <p role="alert">{MONEY_HINT}</p>}
      {!needs('nature') && <label className="block text-sm font-bold">Tipo
        <select className={fieldClass('nature')} value={parsed.nature ?? ''} onChange={(e) => update('nature', e.target.value as QuickNature)}>
          <option value="">Elige el tipo</option>{Object.entries(natureLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>}
      {!needs('account') && <label className="block text-sm font-bold">{parsed.nature === 'internal_transfer' ? 'Cuenta de origen' : 'Cuenta'}
        <select className={fieldClass('account')} value={parsed.account ?? ''} onChange={(e) => update('account', e.target.value)}>
          <option value="">Elige una cuenta</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}
        </select>
      </label>}
      {parsed.nature === 'internal_transfer' && !needs('targetAccount') && <label className="block text-sm font-bold">Cuenta de destino
        <select className={fieldClass('targetAccount')} value={parsed.targetAccount ?? ''} onChange={(e) => update('targetAccount', e.target.value)}>
          <option value="">Elige el destino</option>{accounts.filter((a) => a.id !== parsed.account).map((a) => <option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}
        </select>
      </label>}
      {!needs('currency') && <label className="block text-sm font-bold">Moneda
        <select className={fieldClass('currency')} value={parsed.currency ?? ''} onChange={(e) => update('currency', e.target.value as Currency)}>
          <option value="">Elige la moneda</option>{currencyLabels.map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>}
      {parsed.amount && <p className="text-sm font-bold">Monto leído · {formatMinorMoney(parsed.amount)} {needs('currency') ? '' : parsed.currency ?? ''}</p>}
      {mismatch && <p className="text-sm text-primary">La moneda debe coincidir con la cuenta de destino.</p>}
      {debt && <p className="text-sm">Registra el préstamo desde <Link to="/metas" onClick={onClose} className="font-bold text-primary underline">Metas → Deudas</Link> para llevar sus cuotas y cobros.</p>}
    </>}
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={!ready} className="min-h-12 rounded-xl bg-primary px-4 font-bold text-white disabled:opacity-50"
        onClick={() => {
          if (ready && parsed.amount && parsed.currency && parsed.account && parsed.nature) {
            onApply({ amount: parsed.amount, currency: parsed.currency, account: parsed.account, nature: parsed.nature, targetAccount: parsed.targetAccount }, phrase.trim())
          }
        }}>Continuar con estos datos</button>
      <button type="button" onClick={onClose} className="min-h-12 rounded-xl px-3 font-semibold text-primary">Volver al formulario</button>
    </div>
  </section>
}
