import { formatCurrency } from '@/lib/calculations'
import type { Currency } from '@/types'

interface Props {
  surplusAdvice: { surplus: number; emergencyFundShare: number; investmentShare: number; personalRewardShare: number } | null
  microExpenses: { total: number; percentage: number }
  currency: Currency
}

export function FinancialStrategiesCard({ surplusAdvice, microExpenses, currency }: Props) {
  return <section className="space-y-3 rounded-3xl bg-surface-container-lowest p-5 shadow-sm">
    <h2 className="text-headline-sm font-bold text-on-surface">Tu margen del mes</h2>
    {surplusAdvice ? <>
      <p className="text-body-md text-on-surface-variant">Después de los gastos netos, el resultado del mes es {formatCurrency(surplusAdvice.surplus, currency)}.</p>
      <p className="text-body-sm text-on-surface-variant">Como referencia, puedes decidir cuánto reservar para imprevistos, metas y otros usos.</p>
    </> : <p className="text-body-md text-on-surface-variant">Los gastos netos igualan o superan los ingresos de este mes.</p>}
    {microExpenses.total > 0 && <p className="text-body-sm text-on-surface-variant">Las categorías de cafeterías, comida a domicilio y entretenimiento suman {formatCurrency(microExpenses.total, currency)} este mes.</p>}
  </section>
}
