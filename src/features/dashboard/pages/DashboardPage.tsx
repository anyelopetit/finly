import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { usePrivacyStore, useUIStore } from '@/store'
import { useDataStore } from '@/store/dataStore'
import { useDashboard } from '../hooks/useDashboard'
import { HeroBalanceCard } from '../components/HeroBalanceCard'
import { SetupChecklist } from '../components/SetupChecklist'
import { AccountsCarouselCard } from '@/features/accounts/components/AccountsCarouselCard'
import { ManageAccountsModal } from '@/features/accounts/components/ManageAccountsModal'
import { FinancialSummaryPills } from '../components/FinancialSummaryPills'
import { TransactionItem } from '@/features/transactions'
import { GoalCard } from '@/features/savings'
import { InsightCard, InsightPlaceholder } from '@/components/common/InsightCard'
import { Button } from '@/components/ui/Button'
import { formatPercent } from '@/lib/calculations'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { PiggyBank, PlusCircle, Receipt } from 'lucide-react'

export default function DashboardPage() {
  const { isHidden } = usePrivacyStore()
  const { openAddTransaction } = useUIStore()
  const isDemoMode = useDataStore((state) => state.isDemoMode)
  const navigate = useNavigate()
  const [isAccountsOpen, setIsAccountsOpen] = useState(false)

  const now = new Date()
  const greeting = now.getHours() < 12 ? 'Buenos días' : now.getHours() < 18 ? 'Buenas tardes' : 'Buenas noches'
  const dateLabel = format(now, "EEEE, d 'de' MMMM", { locale: es })

  const {
    profile,
    accounts,
    transactions,
    activeCurrency,
    exchangeRate,
    currentFinancials,
    prevFinancials,
    currentBalance,
    changePercent,
    insights,
    recentTransactions,
    topGoals,
    hasTransactions,
  } = useDashboard()

  const setupSteps = [
    {
      id: 'account',
      title: 'Cuenta y saldo inicial',
      description: 'Así Finly sabe cuánto dinero tienes hoy. No es un gasto: es tu punto de partida.',
      done: accounts.length > 0,
      actionLabel: 'Configurar',
      onAction: () => setIsAccountsOpen(true),
    },
    {
      id: 'calibration',
      title: 'Tu contexto mensual',
      description: 'Ingreso estimado y gastos fijos para darte un diagnóstico real.',
      done: Boolean(profile?.is_financial_profile_calibrated),
      actionLabel: 'Completar',
      onAction: () => navigate('/analisis'),
    },
    {
      id: 'movement',
      title: 'Tu primer movimiento',
      description: 'Registra un gasto o ingreso y mira cómo se actualiza todo automáticamente.',
      done: transactions.length > 0,
      actionLabel: 'Registrar',
      onAction: openAddTransaction,
    },
  ]

  return (
    <div className="flex flex-col w-full pb-8 space-y-4 pt-1">
      {/* 1. Greeting */}
      <div className="flex items-center justify-between">
        <div className="flex flex-col">
          <span className="text-label-sm text-on-surface-variant uppercase tracking-wider font-semibold capitalize">
            {dateLabel}
          </span>
          <h1 className="text-headline-lg text-on-surface tracking-tight mt-0.5 flex items-center gap-1.5">
            {greeting}{profile?.display_name ? `, ${profile.display_name}` : ''} 👋
          </h1>
        </div>
      </div>

      {/* 2. Demo mode banner */}
      {isDemoMode && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-secondary-fixed/60 bg-secondary-fixed/15 px-3.5 py-2.5">
          <p className="min-w-0 text-label-sm leading-4 text-on-surface">
            <span className="font-bold">Modo demo</span> · estás viendo datos de ejemplo. Lo que
            edites aquí no se guarda en tu espacio real.
          </p>
          <Link
            to="/perfil"
            className="shrink-0 rounded-full bg-surface-container-lowest px-3 py-1.5 text-label-sm font-bold text-on-surface shadow-sm"
          >
            Desactivar
          </Link>
        </div>
      )}

      {/* 3. Hero Balance Card */}
      <HeroBalanceCard
        balance={currentBalance}
        changePercent={changePercent}
        currency={activeCurrency}
        exchangeRate={exchangeRate}
        unconfigured={accounts.length === 0}
        hasMovements={hasTransactions}
        onConfigure={() => setIsAccountsOpen(true)}
      />

      {/* 3. Guided setup while the workspace is still empty */}
      <SetupChecklist steps={setupSteps} />

      {/* 4. Monthly Income / Expense pills */}
      <FinancialSummaryPills
        currentFinancials={currentFinancials}
        prevFinancials={prevFinancials}
        currency={activeCurrency}
        empty={!hasTransactions}
      />

      {/* 4. Recent transactions — positioned directly after balance and monthly financials */}
      <div className="bg-surface-container-lowest rounded-3xl p-space-lg shadow-sm space-y-3">
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-2">
            <h2 className="text-headline-sm font-bold text-on-surface">Movimientos Recientes</h2>
            {hasTransactions && (
              <span className="text-label-sm font-semibold bg-surface-container-low text-primary px-2 py-0.5 rounded-full">
                Últimos {recentTransactions.length}
              </span>
            )}
          </div>
          {hasTransactions && (
            <Link to="/movimientos" className="text-label-sm text-primary font-bold hover:underline">
              Ver historial
            </Link>
          )}
        </div>

        {!hasTransactions ? (
          <div className="rounded-2xl bg-surface-container-low/50 p-4 text-center">
            <div className="mx-auto mb-2 grid h-10 w-10 place-items-center rounded-full bg-primary-fixed/40 text-primary">
              <Receipt className="h-5 w-5" />
            </div>
            <p className="text-body-sm font-semibold text-on-surface">
              Aquí verás tus primeros movimientos
            </p>
            <p className="mt-0.5 text-label-sm text-on-surface-variant">
              Un gasto como un café o un ingreso como tu sueldo.
            </p>
            <div className="mt-3 flex items-center justify-center gap-2 text-[11px] font-semibold">
              <span className="rounded-full bg-error-container/40 px-2 py-1 text-error">Gasto · café</span>
              <span className="rounded-full bg-secondary-container/30 px-2 py-1 text-secondary">
                Ingreso · sueldo
              </span>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={openAddTransaction}
              className="mt-3"
            >
              <PlusCircle className="w-4 h-4 mr-1" />
              Registrar mi primer movimiento
            </Button>
          </div>
        ) : (
          <motion.div layout className="space-y-1">
            <AnimatePresence initial={false}>
              {recentTransactions.map((t, i) => (
                <TransactionItem key={t.id} transaction={t} index={i} />
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </div>

      {/* 5. Accounts overview */}
      <AccountsCarouselCard />

      {/* 6. Smart insight */}
      {insights.length > 0 ? (
        <InsightCard insight={insights[0]} />
      ) : (
        <InsightPlaceholder />
      )}

      {/* 7. Goals summary */}
      {topGoals.length > 0 && (
        <div className="bg-surface-container-lowest rounded-3xl p-space-lg shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-secondary-fixed/30 flex items-center justify-center text-on-secondary-container">
                <PiggyBank className="w-4.5 h-4.5" />
              </div>
              <div>
                <h2 className="text-headline-sm font-bold text-on-surface">Ahorro y Metas</h2>
                <span className="text-label-sm text-on-surface-variant">
                  {isHidden ? '••••%%' : `Tasa de ahorro: ${formatPercent(currentFinancials.savings_rate)}`}
                </span>
              </div>
            </div>
            <Link to="/metas" className="text-label-sm text-primary font-bold">
              Ver todas
            </Link>
          </div>
          {topGoals.map((goal, i) => (
            <GoalCard key={goal.id} goal={goal} index={i} compact />
          ))}
        </div>
      )}

      {/* 8. Full-width CTA button */}
      <Button
        variant="secondary"
        fullWidth
        size="lg"
        onClick={openAddTransaction}
        className="shadow-fab"
      >
        <PlusCircle className="w-5 h-5 mr-1" />
        Registrar Nuevo Movimiento
      </Button>

      <ManageAccountsModal
        isOpen={isAccountsOpen}
        onClose={() => setIsAccountsOpen(false)}
      />
    </div>
  )
}
