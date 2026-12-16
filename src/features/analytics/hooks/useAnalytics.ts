import { useMemo, useState } from 'react'
import { useDataStore } from '@/store/dataStore'
import { useCurrencyStore, usePrivacyStore } from '@/store'
import { getAnalyticsFinancials, getCategoryBreakdown, getMonthlyFinancials, getOtherMoneyMovements } from '@/lib/calculations'
import { calculateAccountPositions } from '@/lib/accounts'
import { convertMinor } from '@/lib/fx'
import { financialProfileAmounts } from '@/lib/financialProfile'
import { addMonths, format, startOfMonth } from 'date-fns'
import { es } from 'date-fns/locale'

export function useAnalytics() {
  const { transactions, categories, profile, accounts, transfers, obligationEvents } = useDataStore()
  const { activeCurrency, exchangeRate, usdtRate, eurRate } = useCurrencyStore()
  const { isHidden } = usePrivacyStore()
  const [timeframe, setTimeframe] = useState<'month' | 'all'>('month')
  const [selectedDate, setSelectedDate] = useState(() => startOfMonth(new Date()))
  const selectedYear = selectedDate.getFullYear()
  const selectedMonth = selectedDate.getMonth() + 1
  const moveMonth = (offset: number) => setSelectedDate((date) => addMonths(date, offset))
  const fx = useMemo(() => ({ usd: exchangeRate, usdt: usdtRate, eur: eurRate }), [exchangeRate, usdtRate, eurRate])
  const planned = useMemo(() => financialProfileAmounts(profile, activeCurrency, fx), [profile, activeCurrency, fx])
  const periodKey = format(selectedDate, 'yyyy-MM')
  const filteredTransactions = useMemo(() => timeframe === 'all' ? transactions :
    transactions.filter((t) => t.date.startsWith(periodKey)), [transactions, timeframe, periodKey])
  const filteredEvents = useMemo(() => timeframe === 'all' ? obligationEvents :
    obligationEvents.filter((e) => e.date.startsWith(periodKey)), [obligationEvents, timeframe, periodKey])
  const financials = useMemo(() => getAnalyticsFinancials(filteredTransactions, activeCurrency, fx),
    [filteredTransactions, activeCurrency, fx])
  const breakdown = useMemo(() => getCategoryBreakdown(filteredTransactions, categories, activeCurrency, fx),
    [filteredTransactions, categories, activeCurrency, fx])
  const otherMovements = useMemo(() => getOtherMoneyMovements(filteredTransactions, filteredEvents, activeCurrency, fx, transfers),
    [filteredTransactions, filteredEvents, activeCurrency, fx, transfers])
  const chartData = useMemo(() => breakdown.map((b) => ({ name: b.category.name, value: b.total })), [breakdown])
  const totalExpense = financials.total_expenses
  const monthlyData = useMemo(() => Array.from({ length: 6 }, (_, i) => {
    const date = addMonths(timeframe === 'all' ? startOfMonth(new Date()) : selectedDate, i - 5)
    const f = getMonthlyFinancials(transactions, date.getFullYear(), date.getMonth() + 1, activeCurrency, fx)
    return { month: format(date, 'MMM yy', { locale: es }), Ingresos: f.total_income, Gastos: f.total_expenses }
  }), [transactions, selectedDate, timeframe, activeCurrency, fx])
  const currentBalance = useMemo(() => {
    const positions = calculateAccountPositions(accounts, transactions)
    return accounts.reduce((sum, account) => sum + convertMinor(positions[account.id]?.availableBalance ?? 0,
      account.currency, activeCurrency, fx), 0)
  }, [accounts, transactions, activeCurrency, fx])

  // Rule 50/30/20 breakdown
  const budget503020 = useMemo(() => {
    const needsCategories = new Set([
      'Alimentación',
      'Vivienda',
      'Servicios',
      'Transporte',
      'Salud',
      'Educación',
      'Deudas',
    ])

    let needs = 0
    let wants = 0

    breakdown.forEach((item) => {
      if (needsCategories.has(item.category.name)) {
        needs += item.total
      } else {
        wants += item.total
      }
    })

    const income =
      financials.total_income > 0
        ? financials.total_income
        : profile.is_financial_profile_calibrated ? planned.income : 0
    const savings = Math.max(0, income - (needs + wants))

    const needsPct = income > 0 ? Math.round((needs / income) * 100) : 0
    const wantsPct = income > 0 ? Math.round((wants / income) * 100) : 0
    const savingsPct = income > 0 ? Math.round((savings / income) * 100) : 0

    return {
      needs,
      wants,
      savings,
      income,
      needsPct,
      wantsPct,
      savingsPct,
    }
  }, [breakdown, financials, profile.is_financial_profile_calibrated, planned])

  // Emergency Fund Health
  const emergencyFund = useMemo(() => {
    // Average monthly expenses from past 3 months with data
    const nonZeroExpenses = monthlyData
      .map((d) => d.Gastos)
      .filter((g) => g > 0)

    // Use calibrated fixed expenses if set by user, otherwise calculate from history
    const avgExpense =
      profile.is_financial_profile_calibrated && planned.expenses > 0
        ? planned.expenses
        : nonZeroExpenses.length > 0
        ? nonZeroExpenses.reduce((a, b) => a + b, 0) / nonZeroExpenses.length
        : 0

    const monthsCovered = avgExpense > 0 ? currentBalance / avgExpense : 0
    const targetFund3Months = avgExpense * 3
    const targetFund6Months = avgExpense * 6

    let status: 'critical' | 'building' | 'healthy' | 'optimal' = 'critical'
    if (monthsCovered >= 6) status = 'optimal'
    else if (monthsCovered >= 3) status = 'healthy'
    else if (monthsCovered >= 1) status = 'building'

    return {
      currentBalance,
      avgMonthlyExpense: avgExpense,
      monthsCovered: Math.round(monthsCovered * 10) / 10,
      targetFund3Months,
      targetFund6Months,
      status,
    }
  }, [monthlyData, currentBalance, profile.is_financial_profile_calibrated, planned])

  // Gastos hormiga (Micro-expenses: Cafeterías, Delivery, etc.)
  const microExpenses = useMemo(() => {
    const antCategories = new Set(['Cafeterías', 'Comida a domicilio', 'Otros gastos', 'Entretenimiento'])
    const antItems = breakdown.filter((b) => antCategories.has(b.category.name))
    const totalAnts = antItems.reduce((acc, b) => acc + b.total, 0)
    const percentageOfExpenses = totalExpense > 0 ? Math.round((totalAnts / totalExpense) * 100) : 0

    return {
      total: totalAnts,
      percentage: percentageOfExpenses,
      items: antItems,
    }
  }, [breakdown, totalExpense])

  // Surplus allocation recommendations
  const surplusAdvice = useMemo(() => {
    const surplus = financials.balance
    if (surplus <= 0) return null

    return {
      surplus,
      emergencyFundShare: surplus * 0.5, // 50%
      investmentShare: surplus * 0.3,    // 30%
      personalRewardShare: surplus * 0.2, // 20%
    }
  }, [financials.balance])

  return {
    timeframe,
    setTimeframe,
    selectedYear,
    selectedMonth,
    periodLabel: format(selectedDate, 'MMMM yyyy', { locale: es }),
    moveMonth,
    otherMovements,
    breakdown,
    chartData,
    totalExpense,
    monthlyData,
    financials,
    activeCurrency,
    isHidden,
    currentBalance,
    budget503020,
    emergencyFund,
    microExpenses,
    surplusAdvice,
    profile,
    hasTransactions: transactions.length > 0,
  }
}
