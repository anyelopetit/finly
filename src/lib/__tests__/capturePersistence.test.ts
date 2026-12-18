import 'fake-indexeddb/auto'
import { describe, expect, it, vi } from 'vitest'
import { createEmptyWorkspace } from '@/lib/emptyData'
import type { Account } from '@/types'

const account: Account = { id: 'a', user_id: 'test', name: 'Efectivo', provider: 'Prueba', type: 'cash',
  currency: 'USD', initial_balance: 10000, color: '#000000', icon: 'Wallet', created_at: '2026-12-01', updated_at: '2026-12-01' }
const input = { type: 'expense' as const, amount: 850, currency: 'USD' as const,
  account_id: 'a', category_id: 'uncategorized', date: '2026-12-01' }

describe('guardado rápido', () => {
  it('espera IndexedDB, deduplica doble toque y conserva el borrador ante un fallo', async () => {
    const { useDataStore, replaceWorkspace } = await import('@/store/dataStore')
    await useDataStore.persist.rehydrate()
    await replaceWorkspace({ ...createEmptyWorkspace(), accounts: [account] })
    const store = useDataStore.getState
    const [first, second] = await Promise.all([store().saveTransaction(input, 'quick-1'), store().saveTransaction(input, 'quick-1')])
    expect(first.id).toBe(second.id)
    expect(store().transactions).toHaveLength(1)
    expect(first.category_id).toBe('uncategorized')
    await expect(store().saveTransaction({ ...input, amount: 900 }, 'quick-1')).rejects.toThrow('duplicado')
    const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => { throw new DOMException('Sin espacio', 'QuotaExceededError') })
    try { await expect(store().saveTransaction(input, 'quick-2')).rejects.toThrow() }
    finally { put.mockRestore() }
    expect(store().transactions).toHaveLength(1)
    await store().saveTransaction(input, 'quick-2')
    const burst = Array.from({ length: 20 }, (_, i) => store().saveTransaction(input, 'burst-' + i))
    await Promise.all([...burst, ...Array.from({ length: 20 }, (_, i) => store().saveTransaction(input, 'burst-' + i))])
    await useDataStore.persist.rehydrate()
    expect(store().transactions).toHaveLength(22)
  })
})
