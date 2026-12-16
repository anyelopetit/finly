import { afterEach, describe, expect, it, vi } from 'vitest'

const storageKey = 'finly-local-storage-data'

afterEach(() => {
  localStorage.clear()
  vi.resetModules()
})

describe('recuperación del libro legado', () => {
  it('migra importes v3 a unidades menores y conserva la copia original', async () => {
    const state = {
      accounts: [{ id: 'account-1', initial_balance: 12.34 }],
      transactions: [{ id: 'transaction-1', amount: 2.5 }],
      categories: [],
      goals: [],
      debts: [],
    }
    localStorage.setItem(storageKey, JSON.stringify({ state, version: 3 }))
    const { useDataStore } = await import('@/store/dataStore')
    expect(useDataStore.getState().accounts[0].initial_balance).toBe(1234)
    expect(useDataStore.getState().transactions[0].amount).toBe(250)
    expect(JSON.parse(localStorage.getItem('finly-migration-backup-v3')!)).toEqual(state)
  })

  it('conserva el JSON corrupto para recuperación', async () => {
    localStorage.setItem(storageKey, '{libro incompleto')
    await import('@/store/dataStore')
    const key = Object.keys(localStorage).find((name) => name.startsWith('finly-storage-recovery-'))
    expect(key).toBeDefined()
    expect(localStorage.getItem(key!)).toBe('{libro incompleto')
  })
})
