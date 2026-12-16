import { useMemo, useState } from 'react'
import { useDataStore } from '@/store/dataStore'
import { useCurrencyStore, usePrivacyStore } from '@/store'
import { getGoalAccumulated } from '@/lib/calculations'
import { obligationPosition, projectObligationBook } from '@/lib/obligations'

export function useSavings() {
  const {
    goals,
    debts,
    obligations,
    obligationEvents,
    addGoal,
    addGoalContribution,
    deleteGoal,
  } = useDataStore()

  const { activeCurrency } = useCurrencyStore()
  const { isHidden } = usePrivacyStore()

  const [activeTab, setActiveTab] = useState<'goals' | 'debts'>('goals')

  const totalGoalTarget = useMemo(
    () =>
      goals
        .filter((goal) => goal.currency === activeCurrency)
        .reduce((acc, g) => acc + g.target_amount, 0),
    [goals, activeCurrency]
  )

  const totalGoalSaved = useMemo(
    () =>
      goals
        .filter((goal) => goal.currency === activeCurrency)
        .reduce((acc, g) => acc + getGoalAccumulated(g.contributions || []), 0),
    [goals, activeCurrency]
  )

  const positions = useMemo(() => {
    const book = projectObligationBook(obligations, obligationEvents, debts)
    return book.obligations.map((o) => obligationPosition(o, book.events))
  }, [obligations, obligationEvents, debts])

  const totalDebtRemaining = useMemo(() => positions
    .filter((o) => o.currency === activeCurrency && o.kind !== 'receivable')
    .reduce((sum, o) => sum + o.remainingMinor, 0), [positions, activeCurrency])

  return {
    goals,
    positions,
    activeTab,
    setActiveTab,
    activeCurrency,
    isHidden,
    totalGoalTarget,
    totalGoalSaved,
    totalDebtRemaining,
    addGoal,
    addGoalContribution,
    deleteGoal,
  }
}
