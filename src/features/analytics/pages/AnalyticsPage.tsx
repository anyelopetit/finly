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
  const {
    timeframe,
    setTimeframe,
    breakdown,
    chartData,
    periodLabel,
    moveMonth,
    otherMovements,
    isHidden,
    monthlyData,
    financials,
    activeCurrency,
    budget503020,
    emergencyFund,
    microExpenses,
    surplusAdvice,
    hasTransactions,
    profile,
  } = useAnalytics()

  if (!hasTransactions) {
    return (
      <div className="flex flex-col w-full pb-8 space-y-5 pt-1">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-headline-lg text-on-surface font-bold tracking-tight">
              Análisis Financiero
            </h1>
            <p className="text-body-sm text-on-surface-variant">
              Diagnóstico, ritmo de gastos y estrategias para hacer crecer tu dinero
            </p>
          </div>
        </div>

        {!isHidden && <CalibrationBanner />}
        <AnalyticsEmptyState />
      </div>
    )
  }

  return (
    <div className="flex flex-col w-full pb-8 space-y-5 pt-1">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-headline-lg text-on-surface font-bold tracking-tight">
            Análisis Financiero
          </h1>
          <p className="text-body-sm text-on-surface-variant">
            Diagnóstico, ritmo de gastos y estrategias para hacer crecer tu dinero
          </p>
        </div>
      </div>

      <section aria-label="Periodo de análisis" className="space-y-3">
        <div className="flex p-1 bg-surface-container-low rounded-full">
          {(['month', 'all'] as const).map((value) => <button key={value} type="button"
            onClick={() => setTimeframe(value)} aria-pressed={timeframe === value}
            className={`flex-1 min-h-12 rounded-full text-label-md font-bold ${timeframe === value ? 'bg-surface-container-lowest text-primary shadow-sm' : 'text-on-surface-variant'}`}>
            {value === 'month' ? 'Por mes' : 'Todo el historial'}
          </button>)}
        </div>
        {timeframe === 'month' && <div className="flex items-center justify-between rounded-2xl bg-surface-container-lowest px-2">
          <button type="button" aria-label="Mes anterior" className="grid place-items-center w-12 h-12 text-primary" onClick={() => moveMonth(-1)}><ChevronLeft /></button>
          <p className="text-label-lg font-bold text-on-surface capitalize" aria-live="polite">{periodLabel}</p>
          <button type="button" aria-label="Mes siguiente" className="grid place-items-center w-12 h-12 text-primary" onClick={() => moveMonth(1)}><ChevronRight /></button>
        </div>}
      </section>

      {/* 1. Summary Cards */}
      <ErrorBoundary fallbackTitle="Resumen financiero no disponible">
        <AnalyticsSummaryCards
          financials={financials}
          activeCurrency={activeCurrency}
          isHidden={isHidden}
        />
      </ErrorBoundary>

      <details className="group bg-surface-container-lowest rounded-2xl p-4 shadow-sm">
        <summary className="min-h-12 cursor-pointer text-label-lg font-bold text-on-surface flex items-center justify-between gap-3">
          Otros movimientos de dinero <ChevronDown aria-hidden="true" className="shrink-0 group-open:rotate-180" />
        </summary>
        <p className="text-body-sm text-on-surface-variant mb-3">Estos importes ayudan a entender lo que se movió. Los reembolsos ya reducen el gasto neto y las comisiones ya están incluidas en gastos.</p>
        <dl className="space-y-2">
          {[
            ['Transferencias internas', otherMovements.internalTransfers],
            ['Reembolsos recibidos', otherMovements.refunds],
            ['Capital recibido', otherMovements.principalIn],
            ['Capital pagado o prestado', otherMovements.principalOut],
            ['Pérdidas incobrables', otherMovements.writeOffs],
          ].map(([label, value]) => <div key={label} className="flex justify-between gap-3 text-body-sm">
            <dt>{label}</dt><dd className="font-bold text-right">{formatCurrency(Number(value), activeCurrency, isHidden)}</dd>
          </div>)}
        </dl>
      </details>
      {isHidden ? <p className="rounded-2xl bg-surface-container-low p-4 text-body-sm">Los gráficos están ocultos mientras proteges tus montos.</p> : <>
      <ErrorBoundary fallbackTitle="Gráfico de ingresos y gastos no disponible">
        <MonthlyComparisonBarChart data={monthlyData} currency={activeCurrency} />
      </ErrorBoundary>
      {/* 3. Category Pie Chart */}
      <ErrorBoundary fallbackTitle="Gráfico de categorías no disponible">
        <CategoryPieChart
          breakdown={breakdown}
          chartData={chartData}
          activeCurrency={activeCurrency}
        />
      </ErrorBoundary>

      {timeframe === 'month' && <>
      <CalibrationBanner />
      {/* 4. Regla 50 / 30 / 20 */}
      <ErrorBoundary fallbackTitle="Diagnóstico de presupuesto no disponible">
        <Budget503020Card
          budget={budget503020}
          currency={activeCurrency}
        />
      </ErrorBoundary>

      {/* 5. Fondo de Emergencia */}
      <ErrorBoundary fallbackTitle="Fondo de emergencia no disponible">
        <EmergencyFundCard
          fund={emergencyFund}
          currency={activeCurrency}
        />
      </ErrorBoundary>

      {/* 6. Estrategias y Consejos para Venezuela */}
      <ErrorBoundary fallbackTitle="Estrategias financieras no disponibles">
        <FinancialStrategiesCard
          surplusAdvice={surplusAdvice}
          microExpenses={microExpenses}
          currency={activeCurrency}
          profile={profile}
        />
      </ErrorBoundary>
      </>}
      </>}
    </div>
  )
}
