import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Dexie from 'dexie'

const storageKey = 'finly-local-storage-data'

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
  localStorage.clear()
  indexedDB.deleteDatabase('finly-books')
  vi.resetModules()
})

describe('recuperación del libro legado', () => {
  it('migra v4 a IndexedDB una sola vez y conserva saldos y tasas', async () => {
    const { createEmptyWorkspace } = await import('@/lib/emptyData')
    const { calculateAccountBalances } = await import('@/lib/accounts')
    const state = {
      ...createEmptyWorkspace(),
      accounts: [{ id: 'a', currency: 'USD', initial_balance: 50000 }],
      transactions: [{ id: 't', type: 'expense', amount: 1234, currency: 'USD', account_id: 'a', exchange_rate: 930, market_rate: 1066.89 }],
    }
    const raw = JSON.stringify({ state, version: 4 })
    localStorage.setItem(storageKey, raw)
    const { useDataStore } = await import('@/store/dataStore')
    await useDataStore.persist.rehydrate()
    expect(useDataStore.persist.hasHydrated()).toBe(true)
    const migrated = useDataStore.getState()
    expect(migrated.transactions[0]).toMatchObject({ nature: 'consumption', settlement_status: 'settled', exchange_rate: 930, market_rate: 1066.89 })
    expect(calculateAccountBalances(migrated.accounts, migrated.transactions).a).toBe(48766)
    expect(localStorage.getItem(storageKey)).toBe(raw)
    expect(JSON.parse(localStorage.getItem('finly-real-data-backup')!)).toMatchObject({ moneyUnit: 'minor' })
    const db = new Dexie('finly-books')
    db.version(1).stores({ books: 'key' })
    const books = await db.table('books').toArray()
    expect(books.filter((b) => b.key === storageKey)).toHaveLength(1)
    await useDataStore.persist.rehydrate()
    expect(useDataStore.getState().transactions).toHaveLength(1)
    db.close()
  })

  it('conserva el origen si falla la escritura de la migración', async () => {
    const raw = JSON.stringify({ version: 4, state: { accounts: [], transactions: [], categories: [], transfers: [], goals: [], debts: [] } })
    localStorage.setItem(storageKey, raw)
    const put = vi.spyOn(IDBObjectStore.prototype, 'put')
    const { workspaceStorage } = await import('@/store/workspaceStorage')
    await workspaceStorage.getItem(storageKey)
    put.mockImplementationOnce(() => { throw new DOMException('Sin espacio', 'QuotaExceededError') })
    await expect(workspaceStorage.setItem(storageKey, JSON.stringify({ version: 5, state: JSON.parse(raw).state }))).rejects.toThrow()
    expect(localStorage.getItem(storageKey)).toBe(raw)
    put.mockRestore()
  })

  it('rechaza una migración que modifica montos o pierde vínculos', async () => {
    const state = {
      accounts: [{ id: 'a', currency: 'USD', initial_balance: 50000 }],
      transactions: [{ id: 't', type: 'expense', currency: 'USD', amount: 1000, account_id: 'a' }],
      categories: [], transfers: [], goals: [], debts: [],
    }
    const raw = JSON.stringify({ state, version: 4 })
    localStorage.setItem(storageKey, raw)
    const { workspaceStorage } = await import('@/store/workspaceStorage')
    await workspaceStorage.getItem(storageKey)
    const altered = { ...state, transactions: [{ ...state.transactions[0], amount: 999 }] }
    await expect(workspaceStorage.setItem(storageKey, JSON.stringify({ state: altered, version: 5 }))).rejects.toThrow()
    expect(localStorage.getItem(storageKey)).toBe(raw)
    const db = new Dexie('finly-books')
    db.version(1).stores({ books: 'key' })
    expect(await db.table('books').get(storageKey)).toBeUndefined()
    db.close()
  })

  it('permite recuperar el origen si otra pestaña bloquea IndexedDB', async () => {
    const raw = JSON.stringify({ state: {}, version: 4 })
    localStorage.setItem(storageKey, raw)
    vi.useFakeTimers()
    vi.spyOn(Dexie.prototype, 'open').mockReturnValue(new Promise(() => {}) as ReturnType<Dexie['open']>)
    const { workspaceStorage } = await import('@/store/workspaceStorage')
    const result = expect(workspaceStorage.getItem(storageKey)).rejects.toThrow('bloqueando')
    await vi.advanceTimersByTimeAsync(5000)
    await result
    expect(localStorage.getItem(storageKey)).toBe(raw)
  })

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
    await useDataStore.persist.rehydrate()
    expect(useDataStore.getState().accounts[0].initial_balance).toBe(1234)
    expect(useDataStore.getState().transactions[0].amount).toBe(250)
    expect(JSON.parse(localStorage.getItem('finly-migration-backup-v3')!)).toEqual(state)
  })

  it('conserva el JSON corrupto para recuperación', async () => {
    localStorage.setItem(storageKey, '{libro incompleto')
    const { useDataStore } = await import('@/store/dataStore')
    await useDataStore.persist.rehydrate()
    expect(useDataStore.persist.hasHydrated()).toBe(false)
    const key = Object.keys(localStorage).find((name) => name.startsWith('finly-storage-recovery-'))
    expect(key).toBeDefined()
    expect(localStorage.getItem(key!)).toBe('{libro incompleto')
  })
})
