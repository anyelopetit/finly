import 'fake-indexeddb/auto'
import { describe, expect, it, vi } from 'vitest'
import { createEmptyWorkspace } from '@/lib/emptyData'

describe('cuentas y categorías persistentes', () => {
  it('conserva el libro al fallar y deduplica solicitudes simultáneas', async () => {
    const { useDataStore, replaceWorkspace } = await import('@/store/dataStore')
    await useDataStore.persist.rehydrate()
    await replaceWorkspace(createEmptyWorkspace())
    const store = useDataStore.getState
    const account = { name: 'Cuenta', provider: 'Prueba', type: 'cash' as const, currency: 'USD' as const, initial_balance: 12.5 }
    const category = { name: 'Comida', group: 'expense' as const, icon: 'Tag', color: '#000000' }
    const failWrite = () => vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => {
      throw new DOMException('Sin espacio', 'QuotaExceededError')
    })
    let put = failWrite()
    try { await expect(store().addAccount(account, 'a')).rejects.toThrow() }
    finally { put.mockRestore() }
    expect(store().accounts).toHaveLength(0)
    const [first, repeated] = await Promise.all([store().addAccount(account, 'a'), store().addAccount(account, 'a')])
    expect(first.id).toBe(repeated.id)
    expect(first.is_primary).toBe(true)
    put = failWrite()
    try { await expect(store().addCategory(category, 'c')).rejects.toThrow() }
    finally { put.mockRestore() }
    await Promise.all([store().addCategory(category, 'c'), store().addCategory(category, 'c')])
    put = failWrite()
    try { await expect(store().deleteAccount(first.id)).rejects.toThrow() }
    finally { put.mockRestore() }
    await useDataStore.persist.rehydrate()
    expect(store().accounts).toHaveLength(1)
    expect(store().accounts[0].initial_balance).toBe(1250)
    expect(store().categories.filter((item) => item.id === 'cat-c')).toHaveLength(1)
    await store().deleteAccount(first.id)
    await useDataStore.persist.rehydrate()
    expect(store().accounts).toHaveLength(0)
  })
})
