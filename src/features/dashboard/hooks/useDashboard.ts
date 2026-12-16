import { useMemo } from 'react'
import { useDataStore } from '@/store/dataStore'
import { useCurrencyStore } from '@/store'
import {
  getMonthlyFinancials,
  getCategoryBreakdown,
  generateInsights,
} from '@/lib/calculations'
import { calculateAccountPositions } from '@/lib/accounts'
import { convertMinor } from '@/lib/fx'
import type { Currency } from '@/types'

export function useDashboard() {
  const profile = useDataStore((s) => s.profile)
  const accounts = useDataStore((s) => s.accounts)
  const transactions = useDataStore((s) => s.transactions)
  const transfers = useDataStore((s) => s.transfers)
  const goals = useDataStore((s) => s.goals)
  const categories = useDataStore((s) => s.categories)
  const { activeCurrency, exchangeRate, eurRate, usdtRate } = useCurrencyStore()

  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth() + 1
  const prevMonth = month === 1 ? 12 : month - 1
  const prevYear = month === 1 ? year - 1 : year

  const currentFinancials = useMemo(
    () => getMonthlyFinancials(transactions, year, month, activeCurrency, { usd: exchangeRate, usdt: usdtRate, eur: eurRate }),
    [transactions, year, month, activeCurrency, exchangeRate, usdtRate, eurRate]
  )

  const prevFinancials = useMemo(
    () => getMonthlyFinancials(transactions, prevYear, prevMonth, activeCurrency, { usd: exchangeRate, usdt: usdtRate, eur: eurRate }),
    [transactions, prevYear, prevMonth, activeCurrency, exchangeRate, usdtRate, eurRate]
  )

  const breakdown = useMemo(
    () => getCategoryBreakdown(transactions, categories, activeCurrency, { usd: exchangeRate, usdt: usdtRate, eur: eurRate }),
    [transactions, categories, activeCurrency, exchangeRate, usdtRate, eurRate]
  )

  // Balances are computed per account in its own currency (minor units) and
  // only converted when they are added into the consolidated total.
  const accountPositions = useMemo(() => calculateAccountPositions(accounts, transactions), [accounts, transactions])
  const accountBalances = useMemo(() => Object.fromEntries(
    Object.entries(accountPositions).map(([id, position]) => [id, position.availableBalance])
  ), [accountPositions])

  const nativeTotals = useMemo(() => {
    const totals: Record<Currency, number> = { USD: 0, VES: 0, USDT: 0, EUR: 0 }
    accounts.forEach((account) => {
      totals[account.currency] += accountBalances[account.id] ?? 0
    })
    return totals
  }, [accounts, accountBalances])

  const fxSnapshot = useMemo(
    () => ({ usd: exchangeRate, usdt: usdtRate, eur: eurRate }),
    [exchangeRate, usdtRate, eurRate]
  )

  const currentBalance = useMemo(
    () =>
      accounts.reduce(
        (total, account) =>
          total + convertMinor(accountBalances[account.id] ?? 0, account.currency, activeCurrency, fxSnapshot),
        0
      ),
    [accounts, accountBalances, activeCurrency, fxSnapshot]
  )

  const netFlow = currentFinancials.total_income - currentFinancials.total_expenses
  const previousBalance = currentBalance - netFlow
  const changePercent = previousBalance > 0 ? (netFlow / previousBalance) * 100 : 0

  // 6-month spending rhythm
  const spendingData = useMemo(() => {
    return Array.from({ length: 6 }, (_, i) => {
      const m = ((month - 6 + i + 12) % 12) + 1
      const y = m > month ? year - 1 : year
      const f = getMonthlyFinancials(transactions, y, m, activeCurrency, { usd: exchangeRate, usdt: usdtRate, eur: eurRate })
      return f.total_expenses
    })
  }, [transactions, month, year, activeCurrency, exchangeRate, usdtRate, eurRate])

  const insights = useMemo(
    () => generateInsights(currentFinancials, prevFinancials, breakdown, goals),
    [currentFinancials, prevFinancials, breakdown, goals]
  )

  const recentTransactions = useMemo(() => {
    return [...transactions]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 3)
  }, [transactions])

  const topGoals = useMemo(() => goals.slice(0, 2), [goals])

  return {
    profile,
    accounts,
    transactions,
    transfers,
    goals,
    categories,
    activeCurrency,
    exchangeRate,
    eurRate,
    usdtRate,
    fx: fxSnapshot,
    currentFinancials,
    prevFinancials,
    currentBalance,
    nativeTotals,
    accountBalances,
    accountPositions,
    changePercent,
    spendingData,
    insights,
    recentTransactions,
    topGoals,
    hasTransactions: transactions.length > 0,
    isLoading: false,
  }
}
