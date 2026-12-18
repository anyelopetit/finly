import { useState, useMemo, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useCurrencyStore, usePrivacyStore, useUIStore } from '@/store'
import { useDataStore } from '@/store/dataStore'
import { useDashboard } from '../hooks/useDashboard'
import { HeroBalanceCard } from '../components/HeroBalanceCard'
import { ManageAccountsModal } from '@/features/accounts/components/ManageAccountsModal'
import { FinancialSummaryPills } from '../components/FinancialSummaryPills'
import { TransactionItem } from '@/features/transactions/components/TransactionItem'
import type { TransactionKindFilter } from '@/features/transactions/hooks/useTransactions'
import { GoalCard } from '@/features/savings/components/GoalCard'
import { InsightCard } from '@/components/common/InsightCard'
import { formatPercent } from '@/lib/calculations'
import { convertMinor } from '@/lib/fx'
import { matchesMovementFilter } from '@/lib/movementPresentation'
import type { Currency } from '@/types'
import { cn } from '@/lib/utils'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { PiggyBank, Receipt } from 'lucide-react'

type AccountContext = 'overview' | string

const TYPE_FILTERS: { id: TransactionKindFilter; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'expense', label: 'Gastos' },
  { id: 'income', label: 'Ingresos' },
  { id: 'transfer', label: 'Transferencias' },
]

export default function DashboardPage() {
  const { isHidden } = usePrivacyStore()
  const isDemoMode = useDataStore((state) => state.isDemoMode)
  const navigate = useNavigate()
  const [isAccountsOpen, setIsAccountsOpen] = useState(false)

  const accounts = useDataStore((state) => state.accounts)
  const activeCurrency = useCurrencyStore((state) => state.activeCurrency)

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

  const {
    profile,
    transactions,
    fx,
    currentFinancials,
    prevFinancials,
    accountBalances,
    accountPositions,
    insights,
    topGoals,
    hasTransactions,
  } = useDashboard(displayCurrency, activeAccount?.id)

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
      if (!matchesMovementFilter(t, typeFilter)) return false

      // In Resumen, show each internal transfer only once
      if (!activeAccount && isTransfer && t.transfer_id) {
        if (t.transfer_direction === 'in') return false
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

  const accountLabel = (account: typeof accounts[number]) =>
    account.name.toUpperCase().endsWith(' ' + account.currency) || account.name === account.currency
      ? account.name : account.name + ' · ' + account.currency

  return (
    <div className="flex flex-col w-full pb-8 space-y-4 pt-1">
      {/* 1. Greeting */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-col break-words">
          <span className="text-label-sm text-on-surface-variant uppercase tracking-wider font-semibold capitalize">
            {dateLabel}
          </span>
          <h1 className="text-headline-lg text-on-surface tracking-tight mt-0.5 flex items-center gap-1.5">
            {greeting}{profile?.display_name ? `, ${profile.display_name}` : ''} 👋
          </h1>
        </div>
        {accounts.length > 0 && (
          <button type="button" onClick={() => setIsAccountsOpen(true)}
            className="min-h-12 shrink-0 rounded-xl px-2 text-body-sm font-bold text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
            Mis cuentas
          </button>
        )}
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

      {accounts.length > 0 && (
        <div className="flex flex-wrap items-end gap-3">
          {accounts.length === 1 ? <p className="flex-1 break-words font-semibold">{accountLabel(accounts[0])}</p>
            : accounts.length <= 3 ? <div role="group" aria-label="Ver saldo de" className="grid w-full grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              {[{ id: 'overview', label: 'Todas' }, ...accounts.map((a) => ({ id: a.id, label: accountLabel(a) }))].map(({ id, label }) =>
                <button type="button" key={id} onClick={() => setAccountContext(id)} aria-pressed={accountContext === id}
                  className={cn('min-h-12 break-words rounded-2xl px-3 text-sm font-semibold', accountContext === id
                    ? 'bg-primary text-white' : 'bg-surface-container-lowest text-on-surface')}>{label}</button>)}
            </div> : <label className="min-w-0 flex-[1_1_12rem] space-y-1">
            <span className="block text-body-sm font-semibold text-on-surface">Ver saldo de</span>
            <select
              value={accountContext}
              onChange={(event) => setAccountContext(event.target.value)}
              className="min-h-12 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3 text-body-lg font-semibold text-on-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              <option value="overview">Todas las cuentas</option>
              {accounts.map((account) => <option key={account.id} value={account.id}>{accountLabel(account)}</option>)}
            </select>
          </label>}

        </div>
      )}

      {/* 4. Hero Balance Card */}
      <HeroBalanceCard
        title={(activeAccount ? [activeAccount] : accounts).some((a) => a.initial_balance_known === false)
          ? 'Saldo provisional'
          : activeAccount ? 'Disponible en ' + activeAccount.name : 'Disponible en tus cuentas'}
        balance={heroBalance}
        currency={displayCurrency}
        fx={fx}
        accounts={accounts}
        accountBalances={accountBalances}
        accountPositions={accountPositions}
        activeAccount={activeAccount}
        unconfigured={accounts.length === 0}
        onChangeCurrency={handleSelectCurrency}
        onConfigure={() => setIsAccountsOpen(true)}
      />

      {(activeAccount ? [activeAccount] : accounts).some((a) => a.initial_balance_known === false) && (
        <p className="rounded-2xl bg-surface-container-lowest p-4 text-body-md text-on-surface">
          Falta el saldo inicial. El cálculo parte de cero. Puedes completarlo en <strong>Mis cuentas</strong>.
        </p>
      )}

      {/* 6. Monthly Income / Expense pills */}
      {hasTransactions && <FinancialSummaryPills
        currentFinancials={currentFinancials}
        prevFinancials={prevFinancials}
        currency={displayCurrency}
        empty={!hasTransactions}
      />}

      {/* 7. Contextual "Mis movimientos" */}
      {accounts.length > 0 && <div className="bg-surface-container-lowest rounded-3xl p-space-lg shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-headline-sm font-bold text-on-surface">Mis movimientos</h2>
          {hasTransactions && <Link to={viewAllHref} className="text-label-sm text-primary font-bold hover:underline">
            Ver todos →
          </Link>}
        </div>

        {/* Filter pills */}
        {hasTransactions && (
          <div className="flex flex-wrap items-center gap-1.5 pb-0.5">
            {TYPE_FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTypeFilter(item.id)}
                className={cn(
                  'min-h-12 rounded-full px-3 py-2 text-[0.875rem] font-bold transition-colors cursor-pointer',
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
              Toca + Registrar para anotar tu primera compra
            </p>
            <p className="mt-0.5 text-label-sm text-on-surface-variant">
              Elige la cuenta, escribe cuánto pagaste y toca Guardar gasto. Si recibiste dinero, elige Ingreso.
            </p>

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
      </div>}

      {/* 8. Smart insight */}
      {!isHidden && !activeAccount && insights.length > 0 && (
        <InsightCard insight={insights[0]} />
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
