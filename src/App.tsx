import { useEffect, lazy } from 'react'
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { useCurrencyStore } from '@/store'
import { useDataStore } from '@/store/dataStore'
import { pilotTracker } from '@/lib/pilotMetrics'
import { AndroidLifecycle } from '@/components/common/AndroidLifecycle'

import { DashboardPage } from '@/features/dashboard'
import { AddTransactionModal } from '@/features/transactions/components/AddTransactionModal'
import { OnboardingPage } from '@/features/onboarding'
import { PlusSheet } from '@/features/plus'

const TransactionsPage = lazy(() => import('@/features/transactions/pages/TransactionsPage'))
const TransactionDetailPage = lazy(() => import('@/features/transactions/pages/TransactionDetailPage'))
const SavingsPage = lazy(() => import('@/features/savings/pages/SavingsPage'))
const GoalDetailPage = lazy(() => import('@/features/savings/pages/GoalDetailPage'))
const ProfilePage = lazy(() => import('@/features/profile/pages/ProfilePage'))
const AnalyticsPage = lazy(() => import('@/features/analytics/pages/AnalyticsPage'))

export default function App() {
  const location = useLocation()
  const navigate = useNavigate()
  const isOnboarding = location.pathname === '/onboarding'
  const syncRates = useCurrencyStore((s) => s.syncRates)
  const accountsCount = useDataStore((s) => s.accounts.length)

  useEffect(() => {
    const opened = () => { if (!useDataStore.getState().isDemoMode) pilotTracker.opened() }
    const onVisible = () => { if (document.visibilityState === 'visible') opened() }
    opened()
    window.addEventListener('pageshow', opened)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('pageshow', opened)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  // R7: a brand-new device starts in the empty state, so the first run is the
  // three-step onboarding. Existing users already have an account and skip it.
  useEffect(() => {
    if (isOnboarding) return
    const completed =
      typeof window !== 'undefined' &&
      window.localStorage.getItem('finly_onboarding_completed') === 'true'
    if (!completed && accountsCount === 0) {
      navigate('/onboarding', { replace: true })
    }
  }, [accountsCount, isOnboarding, navigate])

  useEffect(() => {
    // Sincronizar tasa BCV en background con cacheo inteligente de 15 minutos
    syncRates().catch(() => {
      // Ignorar silenciosamente si no hay red, mantendrá el último valor bueno (stale)
    })
  }, [syncRates])

  return (
    <>
      <AndroidLifecycle />
      <Routes>
        {/* Onboarding */}
        <Route path="/onboarding" element={<OnboardingPage />} />

        {/* Dashboard */}
        <Route
          path="/"
          element={
            <AppShell>
              <DashboardPage />
            </AppShell>
          }
        />

        {/* Transactions */}
        <Route
          path="/movimientos"
          element={
            <AppShell>
              <TransactionsPage />
            </AppShell>
          }
        />
        <Route
          path="/movimientos/:id"
          element={
            <AppShell hideNav>
              <TransactionDetailPage />
            </AppShell>
          }
        />

        {/* Savings & Debts */}
        <Route
          path="/metas"
          element={
            <AppShell>
              <SavingsPage />
            </AppShell>
          }
        />
        <Route
          path="/metas/:id"
          element={
            <AppShell hideNav>
              <GoalDetailPage />
            </AppShell>
          }
        />

        {/* Analytics */}
        <Route
          path="/analisis"
          element={
            <AppShell>
              <AnalyticsPage />
            </AppShell>
          }
        />

        {/* Profile / Settings */}
        <Route
          path="/perfil"
          element={
            <AppShell>
              <ProfilePage />
            </AppShell>
          }
        />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {/* Global Add Transaction Modal with shared element transition */}
      {!isOnboarding && <AddTransactionModal />}
      <PlusSheet />
    </>
  )
}
