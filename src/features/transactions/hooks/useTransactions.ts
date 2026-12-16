import { useState, useMemo, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { format, startOfMonth, endOfMonth, subDays, subMonths } from 'date-fns'
import { useCurrencyStore } from '@/store'
import { useDataStore } from '@/store/dataStore'
import type {
  Currency,
  Transaction,
} from '@/types'
import { convertMinor, fxForTransaction } from '@/lib/fx'

export type TransactionKindFilter = 'all' | 'expense' | 'income' | 'transfer'

export type TransactionPeriod =
  | 'all'
  | 'this_month'
  | 'last_7_days'
  | 'last_month'
  | 'custom'

export type TransactionSort = 'date_desc' | 'amount_desc' | 'amount_asc'

export interface TransactionFilters {
  currency: Currency | 'all'
  accountId: string | 'all'
  categoryIds: string[]
  period: TransactionPeriod
  customFrom: string
  customTo: string
  sort: TransactionSort
}

export const DEFAULT_TRANSACTION_FILTERS: TransactionFilters = {
  currency: 'all',
  accountId: 'all',
  categoryIds: [],
  period: 'all',
  customFrom: '',
  customTo: '',
  sort: 'date_desc',
}

const toDateKey = (date: Date) => format(date, 'yyyy-MM-dd')

export function useTransactions() {
  const {
    transactions,
    categories,
    accounts,
    addTransaction,
    deleteTransaction,
    updateTransaction,
  } = useDataStore()
  const { activeCurrency, exchangeRate, usdtRate } = useCurrencyStore()
  const [searchParams] = useSearchParams()

  const initialAccount = searchParams.get('accountId') || 'all'
  const rawType = searchParams.get('type')
  const initialType: TransactionKindFilter =
    rawType === 'expense' || rawType === 'income' || rawType === 'transfer' ? rawType : 'all'

  const [filterType, setFilterType] = useState<TransactionKindFilter>(initialType)
  const [search, setSearch] = useState('')
  const [filters, setFiltersState] = useState<TransactionFilters>({
    ...DEFAULT_TRANSACTION_FILTERS,
    accountId: initialAccount,
  })

  useEffect(() => {
    const paramAccount = searchParams.get('accountId')
    const paramType = searchParams.get('type')
    if (paramAccount) {
      setFiltersState((prev) => ({ ...prev, accountId: paramAccount }))
    }
    if (paramType === 'expense' || paramType === 'income' || paramType === 'transfer' || paramType === 'all') {
      setFilterType(paramType)
    }
  }, [searchParams])

  const setFilters = (updates: Partial<TransactionFilters>) => {
    setFiltersState((prev) => ({ ...prev, ...updates }))
  }

  const resetFilters = () => setFiltersState(DEFAULT_TRANSACTION_FILTERS)

  const activeFilterCount = useMemo(() => {
    let count = 0
    if (filters.currency !== 'all') count += 1
    if (filters.accountId !== 'all') count += 1
    if (filters.categoryIds.length > 0) count += 1
    if (filters.period !== 'all') count += 1
    if (filters.sort !== 'date_desc') count += 1
    return count
  }, [filters])

  const hasActiveFilters = activeFilterCount > 0

  const periodRange = useMemo(() => {
    const now = new Date()
    switch (filters.period) {
      case 'this_month':
        return {
          from: toDateKey(startOfMonth(now)),
          to: toDateKey(endOfMonth(now)),
        }
      case 'last_7_days':
        return { from: toDateKey(subDays(now, 6)), to: toDateKey(now) }
      case 'last_month': {
        const previous = subMonths(now, 1)
        return {
          from: toDateKey(startOfMonth(previous)),
          to: toDateKey(endOfMonth(previous)),
        }
      }
      case 'custom':
        return {
          from: filters.customFrom || null,
          to: filters.customTo || null,
        }
      default:
        return { from: null, to: null }
    }
  }, [filters.period, filters.customFrom, filters.customTo])

  const filteredTransactions = useMemo(() => {
    const query = search.trim().toLowerCase()

    return transactions.filter((transaction) => {
      const isTransfer = Boolean(transaction.transfer_id)
      // Each transfer renders once, from its outgoing leg.
      if (transaction.transfer_direction === 'in' && filters.accountId === 'all') return false
      if (filterType === 'transfer') {
        if (!isTransfer) return false
      } else if (filterType === 'all') {
        // Everything, including transfers.
      } else {
        if (isTransfer) return false
        if (transaction.type !== filterType) return false
      }
      if (filters.currency !== 'all' && transaction.currency !== filters.currency) {
        return false
      }
      if (
        filters.accountId !== 'all' &&
        transaction.account_id !== filters.accountId
      ) {
        return false
      }
      if (
        filters.categoryIds.length > 0 &&
        !filters.categoryIds.includes(transaction.category_id)
      ) {
        return false
      }
      if (periodRange.from && transaction.date < periodRange.from) return false
      if (periodRange.to && transaction.date > periodRange.to) return false
      if (query) {
        const descriptionMatch = transaction.description?.toLowerCase().includes(query)
        const categoryMatch = transaction.category?.name.toLowerCase().includes(query)
        if (!descriptionMatch && !categoryMatch) return false
      }
      return true
    })
  }, [transactions, filterType, filters, periodRange, search])

  const sortedTransactions = useMemo(() => {
    const list = [...filteredTransactions]
    if (filters.sort === 'date_desc') {
      return list.sort((a, b) => {
        const byDate = b.date.localeCompare(a.date)
        if (byDate !== 0) return byDate
        return b.created_at.localeCompare(a.created_at)
      })
    }

    const toActiveAmount = (transaction: Transaction) => {
      const fx = fxForTransaction(transaction, { usd: exchangeRate, usdt: usdtRate })
      return convertMinor(transaction.amount, transaction.currency, activeCurrency, fx)
    }

    return list.sort((a, b) => {
      const difference = toActiveAmount(a) - toActiveAmount(b)
      return filters.sort === 'amount_desc' ? -difference : difference
    })
  }, [filteredTransactions, filters.sort, activeCurrency, exchangeRate, usdtRate])

  const groupedByDate = useMemo(() => {
    const groups: Record<string, Transaction[]> = {}
    sortedTransactions.forEach((transaction) => {
      const dateKey = transaction.date
      if (!groups[dateKey]) groups[dateKey] = []
      groups[dateKey].push(transaction)
    })
    return Object.entries(groups).sort((a, b) => b[0].localeCompare(a[0]))
  }, [sortedTransactions])

  return {
    transactions,
    categories,
    accounts,
    filterType,
    setFilterType,
    search,
    setSearch,
    filters,
    setFilters,
    resetFilters,
    activeFilterCount,
    hasActiveFilters,
    filteredTransactions,
    sortedTransactions,
    groupedByDate,
    addTransaction,
    deleteTransaction,
    updateTransaction,
  }
}
