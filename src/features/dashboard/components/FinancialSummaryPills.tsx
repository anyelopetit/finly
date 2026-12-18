import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { usePrivacyStore } from '@/store'
import { formatCurrency } from '@/lib/calculations'
import type { Currency, MonthlyFinancials } from '@/types'
import { ArrowDown, ArrowUp, TrendingDown, TrendingUp } from 'lucide-react'

interface FinancialSummaryPillsProps {
  currentFinancials: MonthlyFinancials
  prevFinancials: MonthlyFinancials
  currency: Currency
  empty?: boolean
}

export function FinancialSummaryPills({
  currentFinancials,
  prevFinancials,
  currency,
  empty = false,
}: FinancialSummaryPillsProps) {
  const { isHidden } = usePrivacyStore()
  const now = new Date()
  const signed = (amount: number) =>
    (amount < 0 ? '−' : amount > 0 ? '+' : '') + formatCurrency(Math.abs(amount), currency)

  return (
    <div className="grid grid-cols-2 gap-space-sm">
      {/* Income */}
      <div className="bg-surface-container-lowest rounded-DEFAULT p-space-md shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between mb-2">
          <span className="text-label-sm text-on-surface-variant font-medium">
            Ingresos {format(now, 'MMM', { locale: es })}
          </span>
          <div className="w-7 h-7 rounded-full bg-secondary-container/20 flex items-center justify-center text-on-surface-variant">
            <ArrowDown className="w-4 h-4" />
          </div>
        </div>
        <div>
          <p className="break-words text-headline-sm font-bold text-on-surface">
            {empty
              ? '—'
              : isHidden
                ? '••••••'
                : signed(currentFinancials.total_income)}
          </p>

        </div>
      </div>

      {/* Expenses */}
      <div className="bg-surface-container-lowest rounded-DEFAULT p-space-md shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between mb-2">
          <span className="text-label-sm text-on-surface-variant font-medium">
            Gastos {format(now, 'MMM', { locale: es })}
          </span>
          <div className="w-7 h-7 rounded-full bg-error-container/40 flex items-center justify-center text-error">
            <ArrowUp className="w-4 h-4" />
          </div>
        </div>
        <div>
          <p className="break-words text-headline-sm font-bold text-on-surface">
            {empty
              ? '—'
              : isHidden
                ? '••••••'
                : signed(-currentFinancials.total_expenses)}
          </p>
          {empty ? (
            <span className="text-label-sm text-on-surface-variant/70 mt-0.5 inline-block">
              0 registros
            </span>
          ) : (
            !isHidden && prevFinancials.total_expenses > 0 &&
            currentFinancials.total_expenses > 0 && (
              <div className="inline-flex items-center gap-1 bg-surface-container px-1.5 py-0.5 rounded-full mt-0.5">
                {currentFinancials.total_expenses < prevFinancials.total_expenses ? (
                  <TrendingDown className="w-3 h-3 text-on-surface-variant" />
                ) : (
                  <TrendingUp className="w-3 h-3 text-on-surface-variant" />
                )}
                <span className="text-label-sm text-on-surface-variant font-bold">
                  {currentFinancials.total_expenses < prevFinancials.total_expenses ? '-' : '+'}
                  {Math.abs(Math.round(((currentFinancials.total_expenses - prevFinancials.total_expenses) / prevFinancials.total_expenses) * 100))}% vs. mes anterior
                </span>
              </div>
            )
          )}
        </div>
      </div>
    </div>
  )
}
