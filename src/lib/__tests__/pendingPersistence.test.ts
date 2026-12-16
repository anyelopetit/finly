import 'fake-indexeddb/auto'
import { describe, expect, it, vi } from 'vitest'
import Dexie from 'dexie'
import { createEmptyWorkspace } from '@/lib/emptyData'
import { parseWorkspaceBackup } from '@/lib/workspaceBackup'
import type { Account } from '@/types'

const date = '2026-12-01'
const account = (id: string, balance: number): Account => ({
  id, user_id: 'test', name: id, provider: id, type: 'cash', currency: 'USD', initial_balance: balance,
  color: '#000000', icon: 'Wallet', created_at: date, updated_at: date,
})
const input = { type: 'expense' as const, amount: 10000, currency: 'USD' as const, account_id: 'a', category_id: 'cat', date }

describe('persistencia de pendientes y tránsito', () => {
  it('deduplica, conserva estados al rehidratar y rechaza fallos y conflictos', async () => {
    const { useDataStore, replaceWorkspace } = await import('@/store/dataStore')
    await useDataStore.persist.rehydrate()
    await replaceWorkspace({ ...createEmptyWorkspace(), accounts: [account('a', 100000), account('b', 0)] })
    const store = useDataStore.getState
    const pending = await store().addPendingTransaction(input, 'pending')
    await store().addPendingTransaction(input, 'pending')
    expect(store().transactions).toHaveLength(1)
    await store().settleTransaction(pending.id, 9000)
    await store().settleTransaction(pending.id, 9000)
    await expect(store().releaseTransaction(pending.id)).rejects.toThrow()
    const released = await store().addPendingTransaction(input, 'release')
    await store().releaseTransaction(released.id)
    await store().releaseTransaction(released.id)
    await expect(store().settleTransaction(released.id)).rejects.toThrow()
    const transfer = await store().addTransfer({ request_id: 'transit', transit_state: 'initiated',
      from_account_id: 'a', to_account_id: 'b', amount: 10, date })
    await store().transitionTransfer(transfer.id, 'debited_in_transit')
    await store().transitionTransfer(transfer.id, 'debited_in_transit')
    const backup = { ...createEmptyWorkspace(), accounts: store().accounts, transactions: store().transactions,
      transfers: store().transfers, moneyUnit: 'minor', schemaVersion: 5 }
    expect(parseWorkspaceBackup(JSON.stringify(backup)).transfers[0].transit_state).toBe('debited_in_transit')
    expect(() => parseWorkspaceBackup(JSON.stringify({ ...backup, transfers: [{ ...transfer, transit_state: 'completed' }] }))).toThrow('estado')
    await useDataStore.persist.rehydrate()
    expect(store().transfers[0].transit_state).toBe('debited_in_transit')
    const before = store().transactions
    const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => { throw new DOMException('Sin espacio', 'QuotaExceededError') })
    await expect(store().transitionTransfer(transfer.id, 'failed_reverted')).rejects.toThrow()
    put.mockRestore()
    expect(store().transactions).toBe(before)
    await store().transitionTransfer(transfer.id, 'failed_reverted')
    await store().transitionTransfer(transfer.id, 'failed_reverted')
    const completed = await store().addTransfer({ request_id: 'complete', transit_state: 'initiated',
      from_account_id: 'a', to_account_id: 'b', amount: 10, date })
    await store().transitionTransfer(completed.id, 'debited_in_transit')
    await store().transitionTransfer(completed.id, 'completed')
    await store().transitionTransfer(completed.id, 'completed')
    const refund = await store().addRefund({ type: 'income', linked_transaction_id: pending.id, category_id: 'cat',
      amount: 8000, currency: 'USD', account_id: 'a', date, settlement_status: 'pending' })
    await store().updateTransaction(pending.id, { amount: 5000 })
    await expect(store().settleTransaction(refund.id)).rejects.toThrow('exceso')
    await store().settleTransaction(refund.id, undefined, true)
    expect(store().transactions.find((t) => t.id === refund.id)?.settlement_status).toBe('settled')
    const db = new Dexie('finly-books')
    db.version(1).stores({ books: 'key' })
    const table = db.table('books')
    const saved = await table.get('finly-local-storage-data')
    await table.put({ ...saved, revision: saved.revision + 1 })
    await expect(store().addPendingTransaction(input, 'conflict')).rejects.toThrow('otra pestaña')
    expect(store().transactions).toHaveLength(7)
    expect((await table.get('finly-local-storage-data')).value).toBe(saved.value)
    db.close()
  })
})
