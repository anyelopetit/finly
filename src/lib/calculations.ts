// ============================================================
// Finly — Financial Calculations Engine
// All monetary logic is centralized here. No floats for money.
// Amounts are stored and computed as numbers with 2 decimal precision.
// ============================================================

import type {
  Transaction,
  Goal,
  GoalContribution,
  Debt,
  DebtPayment,
  Category,
  MonthlyFinancials,
  CategoryBreakdown,
  Insight,
  Currency,
  Transfer,
  ObligationEvent,
} from '@/types'
import { normalizeTransaction } from '@/lib/transactionNature'
import { convertMinor, fxForTransaction, type FxSnapshot } from '@/lib/fx'
import { format, startOfMonth, endOfMonth, parseISO, isWithinInterval } from 'date-fns'
import { formatMinor } from '@/lib/currency'

// ---- Safe rounding to avoid floating point artifacts ----
export const round2 = (n: number): number => Math.round(n * 100) / 100

// ---- Currency formatters (all monetary args are in minor units) ----
export const formatUSD = (minor: number, hideSensitive = false): string => {
  if (hideSensitive) return '••••••'
  return formatMinor(minor, 'USD')
}

export const formatVES = (minor: number, hideSensitive = false): string => {
  if (hideSensitive) return '••••••'
  return formatMinor(minor, 'VES')
}

export const formatCurrency = (
  minor: number,
  currency: Currency,
  hideSensitive = false
): string => {
  if (hideSensitive) return '••••••'
  return formatMinor(minor, currency)
}

export const formatPercent = (value: number): string => `${round2(value)}%`

// ---- Date helpers ----
export const toISODate = (date: Date): string => format(date, 'yyyy-MM-dd')
export const todayISO = (): string => toISODate(new Date())

export const getMonthRange = (year: number, month: number) => {
  const date = new Date(year, month - 1, 1)
  return {
    start: format(startOfMonth(date), 'yyyy-MM-dd'),
    end: format(endOfMonth(date), 'yyyy-MM-dd'),
  }
}

export const isInMonth = (dateStr: string, year: number, month: number): boolean => {
  const date = parseISO(dateStr)
  const start = startOfMonth(new Date(year, month - 1))
  const end = endOfMonth(new Date(year, month - 1))
  return isWithinInterval(date, { start, end })
}

// ---- Transaction aggregations ----

export const filterTransactionsByMonth = (
  transactions: Transaction[],
  year: number,
  month: number
): Transaction[] => {
  return transactions.filter((t) => isInMonth(t.date, year, month))
}

export const filterByCurrency = (
  transactions: Transaction[],
  currency: Currency
): Transaction[] => {
  return transactions.filter((t) => t.currency === currency)
}

/** Transfer legs move money between the user's own accounts; they are not income or expenses. */
export const isTransferLeg = (transaction: Transaction): boolean =>
  Boolean(transaction.transfer_id)

export const sumIncome = (transactions: Transaction[]): number => {
  return Math.round(
    transactions
      .filter((t) => t.type === 'income' && normalizeTransaction(t).nature === 'earnings' && (t.settlement_status ?? 'settled') === 'settled')
      .reduce((acc, t) => acc + t.amount, 0)
  )
}

export const sumExpenses = (transactions: Transaction[]): number => {
  return Math.round(
    transactions.reduce((total, transaction) => {
      const t = normalizeTransaction(transaction)
      if (t.settlement_status !== 'settled') return total
      if (t.type === 'expense' && (t.nature === 'consumption' || t.nature === 'interest_cost')) return total + t.amount
      if (t.nature === 'refund' && t.linked_transaction_id) return total - t.amount
      if (t.nature === 'internal_transfer' && t.transfer_direction === 'out') return total + (t.transfer_fee_minor || 0)
      return total
    }, 0)
  )
}

/** Economic contribution of a movement, including refunds in their own period. */
export const expenseContribution = (transaction: Transaction): number => sumExpenses([transaction])

/** Total fees paid across transfers, in minor units of each leg's own currency. */
export const sumTransferFees = (transfers: Transfer[]): number =>
  Math.round(transfers.reduce((acc, transfer) => acc + (transfer.fee_amount || 0), 0))

/**
 * Available balance = initial_balance + total_income - total_expenses
 * Note: goal contributions are NOT subtracted again (they're already expenses if recorded)
 */
export const calculateAvailableBalance = (
  initialBalanceMinor: number,
  transactions: Transaction[],
  currency: Currency
): number => {
  const filtered = filterByCurrency(transactions, currency)
  return Math.round(filtered.reduce((balance, transaction) => {
    const t = normalizeTransaction(transaction)
    if (t.settlement_status === 'cancelled' || t.nature === 'write_off') return balance
    if (t.type === 'income') return t.settlement_status === 'settled' ? balance + t.amount : balance
    return balance - t.amount
  }, initialBalanceMinor))
}

/**
 * Savings rate = (income - expenses) / income * 100
 * Returns 0 if income is 0 to avoid division by zero
 */
export const calculateSavingsRate = (income: number, expenses: number): number => {
  if (income <= 0) return 0
  const netSavings = income - expenses
  if (netSavings <= 0) return 0
  return round2((netSavings / income) * 100)
}

/**
 * Monthly financials for a given month/year and currency
 */
/** Convert each movement using its own historical snapshot before aggregation. */
function reportingCurrency(transactions: Transaction[], currency: Currency, fx?: FxSnapshot): Transaction[] {
  if (!fx) return filterByCurrency(transactions, currency)
  return transactions.map((t) => {
    const rates = fxForTransaction(t, fx)
    return { ...t, currency, amount: convertMinor(t.amount, t.currency, currency, rates),
      transfer_fee_minor: t.transfer_fee_minor === undefined ? undefined : convertMinor(t.transfer_fee_minor, t.currency, currency, rates) }
  })
}

export const getMonthlyFinancials = (
  transactions: Transaction[],
  year: number,
  month: number,
  currency: Currency,
  fx?: FxSnapshot
): MonthlyFinancials => {
  const monthly = reportingCurrency(filterTransactionsByMonth(transactions, year, month), currency, fx)
  const total_income = sumIncome(monthly)
  const total_expenses = sumExpenses(monthly)
  const balance = total_income - total_expenses
  const savings_rate = calculateSavingsRate(total_income, total_expenses)

  return { year, month, total_income, total_expenses, balance, savings_rate, currency }
}

/** Period totals use each movement's frozen exchange rates. */
export function getAnalyticsFinancials(transactions: Transaction[], currency: Currency, fx: FxSnapshot) {
  const reported = reportingCurrency(transactions, currency, fx)
  const total_income = sumIncome(reported)
  const total_expenses = sumExpenses(reported)
  const balance = total_income - total_expenses
  return { total_income, total_expenses, balance, currency,
    savings_rate: total_income > 0 ? round2(balance / total_income * 100) : 0 }
}

/** Informational amounts. These are never added to income or expenses again. */
export function getOtherMoneyMovements(transactions: Transaction[], obligationEvents: ObligationEvent[],
  currency: Currency, fx: FxSnapshot, transfers: Transfer[] = []) {
  const totals = { internalTransfers: 0, refunds: 0, principalIn: 0, principalOut: 0, writeOffs: 0 }
  for (const raw of transactions) {
    const t = normalizeTransaction(raw)
    if (t.settlement_status !== 'settled') continue
    const rates = fxForTransaction(t, fx)
    const amount = convertMinor(t.amount, t.currency, currency, rates)
    if (t.nature === 'internal_transfer' && t.transfer_direction === 'out') {
      const transfer = transfers.find((item) => item.id === t.transfer_id)
      const capital = transfer?.amount_out ?? Math.max(0, t.amount - (t.transfer_fee_minor ?? 0))
      totals.internalTransfers += convertMinor(capital, t.currency, currency, rates)
    } else if (t.nature === 'refund') totals.refunds += amount
    else if (t.nature === 'payable_principal' || t.nature === 'receivable_principal') {
      if (t.type === 'income') totals.principalIn += amount
      else totals.principalOut += amount
    }
  }
  for (const event of obligationEvents) {
    if (event.type === 'write_off') totals.writeOffs += convertMinor(event.amountMinor, event.currency, currency, event.fx)
  }
  return totals
}

/**
 * Breakdown of expenses by category for a period
 */
export const getCategoryBreakdown = (
  transactions: Transaction[],
  categories: Category[],
  currency: Currency,
  fx?: FxSnapshot
): CategoryBreakdown[] => {
  const expenses = reportingCurrency(transactions, currency, fx).filter((t) => expenseContribution(t) !== 0)
  const total = sumExpenses(expenses)
  const grouped = new Map<string, { category: Category; total: number; count: number }>()
  for (const t of expenses) {
    const fee = t.nature === 'internal_transfer' && t.transfer_direction === 'out'
    const category = fee ? { id: 'transfer-fees', name: 'Comisiones de transferencias', group: 'expense' as const,
      user_id: null, icon: 'Tag', color: '#7653C8', created_at: t.created_at }
      : categories.find((c) => c.id === t.category_id) ?? {
        id: 'uncategorized', name: t.nature === 'interest_cost' ? 'Intereses' : 'Sin categoría',
        group: 'expense' as const, user_id: null, icon: 'Tag', color: '#7653C8', created_at: t.created_at,
      }
    const group = grouped.get(category.id) ?? { category, total: 0, count: 0 }
    grouped.set(category.id, { ...group, total: group.total + expenseContribution(t), count: group.count + 1 })
  }

  const result: CategoryBreakdown[] = []
  for (const { category, total: catTotal, count } of grouped.values()) {
    if (catTotal === 0) continue
    result.push({
      category,
      total: Math.round(catTotal),
      percentage: total === 0 ? 0 : round2((catTotal / total) * 100),
      count,
    })
  }

  return result.sort((a, b) => b.total - a.total)
}

// ---- Goal calculations ----

export const getGoalAccumulated = (contributions: GoalContribution[]): number => {
  return Math.round(contributions.reduce((acc, c) => acc + c.amount, 0))
}

export const getGoalProgress = (goal: Goal): number => {
  const accumulated = getGoalAccumulated(goal.contributions ?? [])
  if (goal.target_amount <= 0) return 0
  return Math.min(100, round2((accumulated / goal.target_amount) * 100))
}

export const getGoalMonthlyNeeded = (goal: Goal): number | null => {
  if (!goal.deadline) return null
  const accumulated = getGoalAccumulated(goal.contributions ?? [])
  const remaining = goal.target_amount - accumulated
  if (remaining <= 0) return 0

  const now = new Date()
  const deadline = parseISO(goal.deadline)
  const monthsLeft = Math.max(
    1,
    (deadline.getFullYear() - now.getFullYear()) * 12 +
      (deadline.getMonth() - now.getMonth())
  )
  return Math.round(remaining / monthsLeft)
}

// ---- Debt calculations ----

export const getDebtPaid = (payments: DebtPayment[]): number => {
  return Math.round(payments.reduce((acc, p) => acc + p.amount, 0))
}

export const getDebtRemaining = (debt: Debt): number => {
  const paid = getDebtPaid(debt.payments ?? [])
  return Math.max(0, debt.initial_amount - paid)
}

export const getDebtProgress = (debt: Debt): number => {
  if (debt.initial_amount <= 0) return 0
  const paid = getDebtPaid(debt.payments ?? [])
  return Math.min(100, round2((paid / debt.initial_amount) * 100))
}

// ---- Smart Insights (rule-based, no AI) ----

export const generateInsights = (
  currentMonth: MonthlyFinancials,
  prevMonth: MonthlyFinancials,
  categoryBreakdown: CategoryBreakdown[],
  goals: Goal[]
): Insight[] => {
  const insights: Insight[] = []

  // 1. Savings rate trend
  if (currentMonth.total_income > 0 && prevMonth.total_income > 0) {
    const diff = currentMonth.savings_rate - prevMonth.savings_rate
    if (diff >= 3) {
      insights.push({
        id: 'savings-rate-up',
        type: 'positive_trend',
        message: `Tu tasa de ahorro subió del ${formatPercent(prevMonth.savings_rate)} al ${formatPercent(currentMonth.savings_rate)}. ¡Excelente trabajo!`,
        value: diff,
        badge: '↑ Mejora',
      })
    } else if (diff <= -5) {
      insights.push({
        id: 'savings-rate-down',
        type: 'budget_warning',
        message: `Tu tasa de ahorro bajó del ${formatPercent(prevMonth.savings_rate)} al ${formatPercent(currentMonth.savings_rate)} este mes.`,
        value: diff,
        badge: '⚠ Atención',
      })
    }
  }

  // 2. Category spike: any category increased > 20%
  if (categoryBreakdown.length > 0) {
    const topCategory = categoryBreakdown[0]
    if (topCategory.percentage >= 40) {
      insights.push({
        id: 'top-category',
        type: 'category_spike',
        message: `${topCategory.category.name} representa el ${formatPercent(topCategory.percentage)} de tus gastos este mes.`,
        value: topCategory.percentage,
      })
    }
  }

  // 3. Expense reduction vs last month
  if (prevMonth.total_expenses > 0 && currentMonth.total_expenses > 0) {
    const expDiff = prevMonth.total_expenses - currentMonth.total_expenses
    const expDiffPct = round2((expDiff / prevMonth.total_expenses) * 100)
    if (expDiffPct >= 10) {
      insights.push({
        id: 'expenses-down',
        type: 'positive_trend',
        message: `Estás gastando un ${formatPercent(expDiffPct)} menos que el mes pasado. ¡Ritmo perfecto!`,
        value: expDiffPct,
        badge: 'Nuevo',
      })
    }
  }

  // 4. Goal progress nudge
  const nearGoal = goals.find((g) => {
    const pct = getGoalProgress(g)
    return pct >= 60 && pct < 100
  })
  if (nearGoal) {
    const pct = getGoalProgress(nearGoal)
    insights.push({
      id: `goal-${nearGoal.id}`,
      type: 'goal_progress',
      message: `Estás al ${formatPercent(pct)} de tu meta "${nearGoal.name}". ¡Ya casi llegas!`,
      value: pct,
      badge: '🎯 Meta',
    })
  }

  // Return first 2 most relevant insights
  return insights.slice(0, 2)
}
