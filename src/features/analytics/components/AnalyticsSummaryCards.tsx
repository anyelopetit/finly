import { formatCurrency, formatPercent } from '@/lib/calculations'
import type { Currency, MonthlyFinancials } from '@/types'

interface Props {
  financials: Omit<MonthlyFinancials, 'year' | 'month'>
  activeCurrency: Currency
  isHidden: boolean
}

export function AnalyticsSummaryCards({ financials, activeCurrency, isHidden }: Props) {
  const money = (amount: number) => formatCurrency(amount, activeCurrency, isHidden)
  return <section aria-label="Resumen del periodo" className="space-y-3">
    <div className="rounded-3xl bg-inverse-surface p-5 text-white">
      <h2 className="text-body-md font-semibold text-inverse-on-surface">Resultado del periodo</h2>
      <p className="mt-1 text-display font-bold break-words">{money(financials.balance)}</p>
      <p className="mt-1 text-body-sm text-inverse-on-surface">Ingresos reales menos gastos netos.</p>
    </div>
    <div className="grid grid-cols-2 gap-3">
      {[
        ['Ingresos reales', money(financials.total_income)],
        ['Gastos netos', money(financials.total_expenses)],
      ].map(([label, value]) => <div key={label} className="min-w-0 rounded-2xl bg-surface-container-lowest p-4 shadow-sm">
        <h3 className="text-body-sm text-on-surface-variant">{label}</h3>
        <p className="mt-1 text-headline-sm font-bold text-on-surface break-words">{value}</p>
      </div>)}
    </div>
    <p className="text-body-sm text-on-surface-variant">Tasa de ahorro · {isHidden ? '••••%' : financials.total_income > 0 ? formatPercent(financials.savings_rate) : 'Sin ingresos'}</p>
  </section>
}
