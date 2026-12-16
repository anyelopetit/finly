import { formatCurrency, formatPercent } from '@/lib/calculations'
import type { Currency, MonthlyFinancials } from '@/types'

interface Props {
  financials: Omit<MonthlyFinancials, 'year' | 'month'>
  activeCurrency: Currency
  isHidden: boolean
}

export function AnalyticsSummaryCards({ financials, activeCurrency, isHidden }: Props) {
  const money = (amount: number) => formatCurrency(amount, activeCurrency, isHidden)
  return <section aria-label="Resumen del periodo" className="grid grid-cols-2 gap-3">
    {[
      ['Ingresos reales', money(financials.total_income)],
      ['Gastos netos', money(financials.total_expenses)],
      ['Resultado del periodo', money(financials.balance)],
      ['Tasa de ahorro', isHidden ? '••••%' : financials.total_income > 0 ? formatPercent(financials.savings_rate) : 'Sin ingresos'],
    ].map(([label, value]) => <div key={label} className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm min-w-0">
      <h2 className="text-label-sm text-on-surface-variant font-medium">{label}</h2>
      <p className="text-headline-sm font-bold text-on-surface mt-1 break-words">{value}</p>
    </div>)}
  </section>
}
