import 'fake-indexeddb/auto'
import { describe, expect, it, vi } from 'vitest'
import Dexie from 'dexie'
import { createEmptyWorkspace } from '@/lib/emptyData'
import { parseWorkspaceBackup } from '@/lib/workspaceBackup'
import type { Account, Transaction } from '@/types'

const stamp = '2026-11-12T12:00:00Z'
const account: Account = { id: 'a', user_id: 'test', name: 'Cuenta', provider: 'Efectivo', type: 'cash',
  currency: 'USD', initial_balance: 50000, color: '#000000', icon: 'Wallet', created_at: stamp, updated_at: stamp }
const parent: Transaction = { id: 'expense', user_id: 'test', type: 'expense', nature: 'consumption',
  settlement_status: 'settled', amount: 10000, currency: 'USD', account_id: 'a', category_id: 'cat',
  description: 'Compra', date: '2026-11-12', exchange_rate: 930, market_rate: 1000, eur_rate: 1100,
  created_at: stamp, updated_at: stamp }
const input = { type: 'income' as const, linked_transaction_id: 'expense', category_id: 'cat', amount: 4000,
  currency: 'USD' as const, account_id: 'a', date: '2026-12-02', request_id: 'refund',
  exchange_rate: 930, market_rate: 1000, eur_rate: 1100 }

describe('persistencia atómica de reembolsos', () => {
  it('reintenta, edita y revierte sin perder datos ante fallos o conflictos', async () => {
    const { useDataStore, replaceWorkspace } = await import('@/store/dataStore')
    await useDataStore.persist.rehydrate()
    const workspace = { ...createEmptyWorkspace(), accounts: [account], transactions: [parent] }
    await replaceWorkspace(workspace)
    const store = useDataStore.getState
    await store().addRefund(input)
    await store().addRefund(input)
    expect(store().transactions).toHaveLength(2)
    await store().editRefund('refund', { ...input, amount: 5000 })
    await store().updateTransaction('expense', { category_id: 'new-category', amount: 12000 })
    expect(store().transactions.find((t) => t.id === 'refund')).toMatchObject({ amount: 5000, category_id: 'new-category' })
    await expect(store().deleteTransaction('expense')).rejects.toThrow('reembolsos')
    await expect(store().updateTransaction('expense', { amount: 3000 })).rejects.toThrow('exceso')
    const backup = { ...workspace, transactions: store().transactions, moneyUnit: 'minor', schemaVersion: 5 }
    expect(parseWorkspaceBackup(JSON.stringify(backup)).transactions).toHaveLength(2)
    expect(() => parseWorkspaceBackup(JSON.stringify({ ...backup, transactions: [
      { ...parent, settlement_status: 'pending' }, store().transactions.find((t) => t.id === 'refund'),
    ] }))).toThrow()

    const before = store().transactions
    const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => { throw new DOMException('Sin espacio', 'QuotaExceededError') })
    await expect(store().resolveRefund('refund', { kind: 'earnings' })).rejects.toThrow()
    put.mockRestore()
    expect(store().transactions).toBe(before)

    const db = new Dexie('finly-books')
    db.version(1).stores({ books: 'key' })
    const table = db.table('books')
    const saved = await table.get('finly-local-storage-data')
    await table.put({ ...saved, revision: saved.revision + 1 })
    await expect(store().deleteExpenseWithRefunds('expense', { kind: 'delete' })).rejects.toThrow('otra pestaña')
    expect(store().transactions).toBe(before)
    expect((await table.get('finly-local-storage-data')).value).toBe(saved.value)
    db.close()
  })
})
