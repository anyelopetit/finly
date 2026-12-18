import { Link } from 'react-router-dom'
import { useDataStore } from '@/store/dataStore'
import { useCurrencyStore, usePrivacyStore } from '@/store'
import { expenseNetBreakdown } from '@/lib/refunds'
import { formatCurrency } from '@/lib/calculations'
import type { Transaction } from '@/types'
import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'

export function ExpenseNetBreakdown({ transaction }: { transaction: Transaction }) {
  const transactions = useDataStore((s) => s.transactions)
  const { exchangeRate, usdtRate, eurRate } = useCurrencyStore()
  const hidden = usePrivacyStore((s) => s.isHidden)
  const breakdown = expenseNetBreakdown(transaction, transactions, { usd: exchangeRate, usdt: usdtRate, eur: eurRate })
  if (!breakdown.refundTransactions.length) return null
  const money = (amount: number) => formatCurrency(amount, transaction.currency, hidden)
  return <section className="space-y-2 rounded-2xl bg-surface-container-lowest p-5 shadow-card">
    <h2 className="font-bold">La compra te costó {money(breakdown.netMinor)}</h2>
    {breakdown.refundedMinor > 0 && <p>Te devolvieron {money(breakdown.refundedMinor)}.</p>}
    <details><summary className="min-h-12 cursor-pointer py-3 font-semibold text-primary">Ver el cálculo</summary>
    {[['Gasto original', breakdown.originalMinor], ['Reembolsado', breakdown.refundedMinor], ['Neto acumulado', breakdown.netMinor]].map(([label, value]) =>
      <div key={label} className="flex justify-between text-sm"><span>{label}</span><strong>{money(Number(value))}</strong></div>)}
    <div className="space-y-2 border-t pt-2">
      {breakdown.refundTransactions.map((refund) => <Link key={refund.id} to={'/movimientos/' + refund.id}
        className="flex justify-between text-sm text-primary">
        <span>{format(parseISO(refund.date), 'd MMM yyyy', { locale: es })} · {refund.settlement_status === 'settled' ? 'Recibido' : refund.settlement_status === 'pending' ? 'Por recibir' : 'Anulado'}</span>
        <span>{formatCurrency(refund.amount, refund.currency, hidden)}</span>
      </Link>)}
    </div>
    </details>
  </section>
}
