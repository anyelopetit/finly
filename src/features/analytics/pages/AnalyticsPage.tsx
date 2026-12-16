import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAnalytics } from '../hooks/useAnalytics'
import { CalibrationBanner } from '../components/CalibrationBanner'
import { CategoryPieChart } from '../components/CategoryPieChart'
import { MonthlyComparisonBarChart } from '../components/MonthlyComparisonBarChart'
import { AnalyticsSummaryCards } from '../components/AnalyticsSummaryCards'
import { Budget503020Card } from '../components/Budget503020Card'
import { EmergencyFundCard } from '../components/EmergencyFundCard'
import { FinancialStrategiesCard } from '../components/FinancialStrategiesCard'
import { AnalyticsEmptyState } from '../components/AnalyticsEmptyState'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { formatCurrency } from '@/lib/calculations'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'

export default function AnalyticsPage() {
  const { timeframe, setTimeframe, breakdown, chartData, periodLabel, moveMonth, otherMovements,
    isHidden, monthlyData, financials, activeCurrency, budget503020, emergencyFund, microExpenses,
    surplusAdvice, hasTransactions } = useAnalytics()
  const [params] = useSearchParams()
  const [planningOpen, setPlanningOpen] = useState(() => params.get('plan') === '1')
  const [chartsOpen, setChartsOpen] = useState(false)
  const planning = <details open={planningOpen} onToggle={(event) => setPlanningOpen(event.currentTarget.open)}
    className="group space-y-3 rounded-2xl bg-surface-container-low p-4">
    <summary className="flex min-h-12 cursor-pointer items-center justify-between font-bold text-primary">
      Planificación opcional <ChevronDown aria-hidden="true" className="group-open:rotate-180" />
    </summary>
    {planningOpen && <>
      <CalibrationBanner />
      {!isHidden && timeframe === 'month' && hasTransactions && <>
        {budget503020.income > 0 && <ErrorBoundary fallbackTitle="Presupuesto no disponible"><Budget503020Card budget={budget503020} currency={activeCurrency} /></ErrorBoundary>}
        {emergencyFund.avgMonthlyExpense > 0 && <ErrorBoundary fallbackTitle="Fondo no disponible"><EmergencyFundCard fund={emergencyFund} currency={activeCurrency} /></ErrorBoundary>}
        {(financials.total_income > 0 || financials.total_expenses > 0) && <ErrorBoundary fallbackTitle="Distribución no disponible"><FinancialStrategiesCard surplusAdvice={surplusAdvice} microExpenses={microExpenses} currency={activeCurrency} /></ErrorBoundary>}
      </>}
    </>}
  </details>

  return <div className="flex w-full flex-col space-y-5 pb-8 pt-1">
    <h1 className="text-headline-lg font-bold tracking-tight text-on-surface">Análisis Financiero</h1>
    {!hasTransactions ? <><AnalyticsEmptyState />{planning}</> : <>
      <section aria-label="Periodo de análisis" className="space-y-3">
        <div className="flex rounded-full bg-surface-container-low p-1">
          {(['month', 'all'] as const).map((value) => <button key={value} type="button"
            onClick={() => setTimeframe(value)} aria-pressed={timeframe === value}
            className={`min-h-12 flex-1 rounded-full text-label-md font-bold ${timeframe === value ? 'bg-surface-container-lowest text-primary shadow-sm' : 'text-on-surface-variant'}`}>
            {value === 'month' ? 'Por mes' : 'Todo el historial'}</button>)}
        </div>
        {timeframe === 'month' && <div className="flex items-center justify-between rounded-2xl bg-surface-container-lowest px-2">
          <button type="button" aria-label="Mes anterior" className="grid h-12 w-12 place-items-center text-primary" onClick={() => moveMonth(-1)}><ChevronLeft /></button>
          <p className="text-label-lg font-bold capitalize text-on-surface" aria-live="polite">{periodLabel}</p>
          <button type="button" aria-label="Mes siguiente" className="grid h-12 w-12 place-items-center text-primary" onClick={() => moveMonth(1)}><ChevronRight /></button>
        </div>}
      </section>
      <ErrorBoundary fallbackTitle="Resumen financiero no disponible">
        <AnalyticsSummaryCards financials={financials} activeCurrency={activeCurrency} isHidden={isHidden} />
      </ErrorBoundary>
      <details className="group rounded-2xl bg-surface-container-lowest p-4 shadow-sm">
        <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-3 text-label-lg font-bold text-on-surface">
          Otros movimientos de dinero <ChevronDown aria-hidden="true" className="shrink-0 group-open:rotate-180" />
        </summary>
        <p className="mb-3 text-body-sm text-on-surface-variant">Estos importes explican otros cambios de saldo. Los reembolsos reducen el gasto neto y las comisiones ya están incluidas en gastos.</p>
        <dl className="space-y-2">{[
          ['Transferencias internas', otherMovements.internalTransfers], ['Reembolsos recibidos', otherMovements.refunds],
          ['Capital recibido', otherMovements.principalIn], ['Capital pagado o prestado', otherMovements.principalOut],
          ['Pérdidas incobrables', otherMovements.writeOffs],
        ].map(([label, value]) => <div key={label} className="flex justify-between gap-3 text-body-sm">
          <dt>{label}</dt><dd className="text-right font-bold">{formatCurrency(Number(value), activeCurrency, isHidden)}</dd>
        </div>)}</dl>
      </details>
      {isHidden ? <p className="rounded-2xl bg-surface-container-low p-4 text-body-sm">Los gráficos están ocultos mientras proteges tus montos.</p> :
        <details className="group space-y-3 rounded-2xl bg-surface-container-low p-4" onToggle={(event) => setChartsOpen(event.currentTarget.open)}>
          <summary className="flex min-h-12 cursor-pointer items-center justify-between font-bold text-primary">Gráficos y categorías <ChevronDown aria-hidden="true" className="group-open:rotate-180" /></summary>
          {chartsOpen && <><ErrorBoundary fallbackTitle="Gráfico no disponible"><MonthlyComparisonBarChart data={monthlyData} currency={activeCurrency} /></ErrorBoundary>
            <ErrorBoundary fallbackTitle="Categorías no disponibles"><CategoryPieChart breakdown={breakdown} chartData={chartData} activeCurrency={activeCurrency} /></ErrorBoundary></>}
        </details>}
      {timeframe === 'month' && planning}
    </>}
  </div>
}
