import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { financialFixture } from './financialFixture'

it('migra las tasas del libro antes de persistir v5 y las conserva al reiniciar sin red', async () => {
  const current = financialFixture()
  localStorage.setItem('finly-local-storage-data', JSON.stringify({ version: 4, state: current }))
  const { useDataStore } = await import('@/store/dataStore')
  const { useCurrencyStore } = await import('@/store')
  const { readStoredRecovery } = await import('@/store/workspaceStorage')
  await useDataStore.persist.rehydrate()
  expect(useDataStore.persist.hasHydrated()).toBe(true)
  expect(JSON.parse((await readStoredRecovery())!).state.rateHistory).toEqual(current.rateHistory)
  useCurrencyStore.setState({ ratesHistory: [], exchangeRate: 10 })
  await useDataStore.persist.rehydrate()
  expect(useCurrencyStore.getState().exchangeRate).toBe(930)
  expect(useCurrencyStore.getState().ratesHistory).toEqual(current.rateHistory)
})
