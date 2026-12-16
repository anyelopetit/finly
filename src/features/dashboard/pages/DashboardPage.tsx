import { useState, useMemo, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { usePrivacyStore, useUIStore } from '@/store'
import { useDataStore } from '@/store/dataStore'
import { useDashboard } from '../hooks/useDashboard'
import { HeroBalanceCard } from '../components/HeroBalanceCard'
import { SetupChecklist } from '../components/SetupChecklist'
import { ManageAccountsModal } from '@/features/accounts/components/ManageAccountsModal'
import { FinancialSummaryPills } from '../components/FinancialSummaryPills'
import { TransactionItem } from '@/features/transactions'
import type { TransactionKindFilter } from '@/features/transactions/hooks/useTransactions'
import { GoalCard } from '@/features/savings'
import { InsightCard, InsightPlaceholder } from '@/components/common/InsightCard'
import { Button } from '@/components/ui/Button'
import { formatPercent } from '@/lib/calculations'
import { convertMinor } from '@/lib/fx'
import { getAccountIconComponent } from '@/lib/accounts'
import type { Currency } from '@/types'
import { cn } from '@/lib/utils'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { PiggyBank, PlusCircle, Receipt, Layers, ChevronRight } from 'lucide-react'

type AccountContext = 'overview' | string

const TYPE_FILTERS: { id: TransactionKindFilter; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'expense', label: 'Gastos' },
  { id: 'income', label: 'Ingresos' },
  { id: 'transfer', label: 'Transferencias' },
]

export default function DashboardPage() {
  const { isHidden } = usePrivacyStore()
  const { openAddTransaction } = useUIStore()
  const isDemoMode = useDataStore((state) => state.isDemoMode)
  const navigate = useNavigate()
  const [isAccountsOpen, setIsAccountsOpen] = useState(false)

  const {
    profile,
    accounts,
    transactions,
    activeCurrency,
    fx,
    currentFinancials,
    prevFinancials,
    accountBalances,
    accountPositions,
    changePercent,
    insights,
    topGoals,
    hasTransactions,
  } = useDashboard()

  // Single source of truth for Dashboard context
  const [accountContext, setAccountContext] = useState<AccountContext>('overview')
  const setDashboardAccountId = useUIStore((state) => state.setDashboardAccountId)
  const [typeFilter, setTypeFilter] = useState<TransactionKindFilter>('all')
  const [displayCurrencies, setDisplayCurrencies] = useState<Record<string, Currency>>({})

  // If the selected account is deleted, fall back to Resumen
  const activeAccount = useMemo(
    () => (accountContext === 'overview' ? null : accounts.find((a) => a.id === accountContext) ?? null),
    [accountContext, accounts]
  )

  useEffect(() => {
    setDashboardAccountId(activeAccount?.id ?? null)
    return () => setDashboardAccountId(null)
  }, [activeAccount?.id, setDashboardAccountId])

  useEffect(() => {
    if (accountContext !== 'overview' && !activeAccount) {
      setAccountContext('overview')
    }
  }, [accountContext, activeAccount])

  // If all active accounts share the same currency, Resumen defaults to that native currency.
  const defaultOverviewCurrency = useMemo<Currency>(() => {
    if (accounts.length > 0) {
      const uniqueCurrencies = new Set(accounts.map((a) => a.currency))
      if (uniqueCurrencies.size === 1) {
        return accounts[0].currency
      }
    }
    return activeCurrency
  }, [accounts, activeCurrency])

  // Display currency per context (remembers user choice in session)
  const displayCurrency: Currency =
    displayCurrencies[accountContext] ??
    (activeAccount ? activeAccount.currency : defaultOverviewCurrency)

  const handleSelectCurrency = (nextCurrency: Currency) => {
    setDisplayCurrencies((prev) => ({
      ...prev,
      [accountContext]: nextCurrency,
    }))
  }

  // Contextual balance computed directly from native account balances (no double conversion)
  const heroBalance = useMemo(() => {
    if (activeAccount) {
      const native = accountBalances[activeAccount.id] ?? 0
      return activeAccount.currency === displayCurrency
        ? native
        : convertMinor(native, activeAccount.currency, displayCurrency, fx)
    }
    return accounts.reduce((total, acc) => {
      const native = accountBalances[acc.id] ?? 0
      return (
        total +
        (acc.currency === displayCurrency
          ? native
          : convertMinor(native, acc.currency, displayCurrency, fx))
      )
    }, 0)
  }, [activeAccount, accounts, accountBalances, displayCurrency, fx])

  // Contextual filtered transactions (max 10)
  const contextualMovements = useMemo(() => {
    const sorted = [...transactions].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    )

    const seenTransfers = new Set<string>()
    const filtered = sorted.filter((t) => {
      // Account scope
      if (activeAccount && t.account_id !== activeAccount.id) {
        return false
      }

      // Type filter
      const isTransfer = Boolean(t.transfer_id)
      if (typeFilter === 'transfer' && !isTransfer) return false
      if (typeFilter === 'expense' && (isTransfer || t.type !== 'expense')) return false
      if (typeFilter === 'income' && (isTransfer || t.type !== 'income')) return false

      // In Resumen, show each internal transfer only once
      if (!activeAccount && isTransfer && t.transfer_id) {
        if (seenTransfers.has(t.transfer_id)) return false
        seenTransfers.add(t.transfer_id)
      }

      return true
    })

    return filtered.slice(0, 10)
  }, [transactions, activeAccount, typeFilter])

  // Build /movimientos link preserving active filters
  const viewAllHref = useMemo(() => {
    const params = new URLSearchParams()
    if (activeAccount) params.set('accountId', activeAccount.id)
    if (typeFilter !== 'all') params.set('type', typeFilter)
    const qs = params.toString()
    return qs ? `/movimientos?${qs}` : '/movimientos'
  }, [activeAccount, typeFilter])

  const now = new Date()
  const greeting = now.getHours() < 12 ? 'Buenos días' : now.getHours() < 18 ? 'Buenas tardes' : 'Buenas noches'
  const dateLabel = format(now, "EEEE, d 'de' MMMM", { locale: es })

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

      {/* 3. Contextual Account Tabs + "Mis cuentas" link */}
      {accounts.length > 0 && (
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setAccountContext('overview')}
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2.5 py-[5px] text-[11.5px] leading-4 font-bold whitespace-nowrap transition-colors shrink-0 cursor-pointer',
                accountContext === 'overview'
                  ? 'bg-secondary-fixed text-on-secondary-fixed shadow-xs'
                  : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
              )}
            >
              <Layers className="w-3 h-3" />
              <span>Resumen</span>
            </button>

            {accounts.map((acc) => {
              const IconComp = getAccountIconComponent(acc.icon)
              const active = accountContext === acc.id
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => setAccountContext(acc.id)}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full px-2.5 py-[5px] text-[11.5px] leading-4 font-bold whitespace-nowrap transition-colors shrink-0 cursor-pointer',
                    active
                      ? 'bg-secondary-fixed text-on-secondary-fixed shadow-xs'
                      : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
                  )}
                >
                  <IconComp className="w-3 h-3" />
                  <span>{acc.name}</span>
                </button>
              )
            })}
          </div>

          <button
            type="button"
            onClick={() => setIsAccountsOpen(true)}
            className="shrink-0 inline-flex items-center gap-0.5 text-label-sm font-bold text-primary hover:underline cursor-pointer pl-1"
          >
            <span>Mis cuentas</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 4. Hero Balance Card */}
      <HeroBalanceCard
        title={activeAccount ? activeAccount.name : 'Balance general'}
        balance={heroBalance}
        changePercent={changePercent}
        currency={displayCurrency}
        fx={fx}
        accounts={accounts}
        accountBalances={accountBalances}
        accountPositions={accountPositions}
        activeAccount={activeAccount}
        unconfigured={accounts.length === 0}
        hasMovements={hasTransactions}
        onChangeCurrency={handleSelectCurrency}
        onConfigure={() => setIsAccountsOpen(true)}
      />

      {/* 5. Guided setup while the workspace is still empty */}
      <SetupChecklist steps={setupSteps} />

      {/* 6. Monthly Income / Expense pills */}
      <FinancialSummaryPills
        currentFinancials={currentFinancials}
        prevFinancials={prevFinancials}
        currency={displayCurrency}
        empty={!hasTransactions}
      />

      {/* 7. Contextual "Mis movimientos" */}
      <div className="bg-surface-container-lowest rounded-3xl p-space-lg shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-headline-sm font-bold text-on-surface">Mis movimientos</h2>
          <Link to={viewAllHref} className="text-label-sm text-primary font-bold hover:underline">
            Ver todos →
          </Link>
        </div>

        {/* Filter pills */}
        {hasTransactions && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {TYPE_FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTypeFilter(item.id)}
                className={cn(
                  'rounded-full px-2.5 py-[5px] text-[11.5px] leading-4 font-bold whitespace-nowrap transition-colors cursor-pointer',
                  typeFilter === item.id
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}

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
        ) : contextualMovements.length === 0 ? (
          <div className="rounded-2xl bg-surface-container-low/40 p-5 text-center space-y-1">
            <p className="text-body-sm font-semibold text-on-surface">
              Aún no hay movimientos aquí
            </p>
            <p className="text-label-sm text-on-surface-variant">
              Prueba cambiar el filtro o selecciona otra cuenta arriba.
            </p>
          </div>
        ) : (
          <motion.div layout className="space-y-1">
            <AnimatePresence initial={false}>
              {contextualMovements.map((t, i) => (
                <TransactionItem key={t.id} transaction={t} index={i} accountId={activeAccount?.id} />
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </div>

      {/* 8. Smart insight */}
      {insights.length > 0 ? (
        <InsightCard insight={insights[0]} />
      ) : (
        <InsightPlaceholder />
      )}

      {/* 9. Goals summary */}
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

      {/* Accounts Manager Modal -> clicking any account opens /movimientos?accountId=... */}
      <ManageAccountsModal
        isOpen={isAccountsOpen}
        onClose={() => setIsAccountsOpen(false)}
        onSelectAccount={(account) => {
          setIsAccountsOpen(false)
          navigate(`/movimientos?accountId=${encodeURIComponent(account.id)}`)
        }}
      />
    </div>
  )
}
