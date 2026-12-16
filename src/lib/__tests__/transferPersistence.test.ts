import 'fake-indexeddb/auto'
import { describe, expect, it, vi } from 'vitest'
import Dexie from 'dexie'
import { createEmptyWorkspace } from '@/lib/emptyData'
import type { Account, CreateTransferInput } from '@/types'

const date = '2026-01-10'
const account = (id: string, currency: Account['currency']): Account => ({
  id, user_id: 'test', name: id, provider: id, type: 'cash', currency, initial_balance: 200000,
  color: '#000000', icon: 'Wallet', created_at: date, updated_at: date,
})
const input: CreateTransferInput = {
  request_id: 'tr-test', from_account_id: 'a', to_account_id: 'b', amount: 1500,
  source_total: 1528.55, fee: 5, date, exchange_rate: 930, market_rate: 930, eur_rate: 1000,
}

describe('persistencia atómica de transferencias', () => {
  it('reintenta sin duplicar, edita, revierte y rechaza fallos o conflictos', async () => {
    const { useDataStore, replaceWorkspace } = await import('@/store/dataStore')
    await useDataStore.persist.rehydrate()
    await replaceWorkspace({ ...createEmptyWorkspace(), accounts: [account('a', 'USD'), account('b', 'USDT')] })
    const store = useDataStore.getState
    const transfer = await store().addTransfer(input)
    await store().addTransfer(input)
    expect(store().transfers).toHaveLength(1)
    expect(store().transactions).toHaveLength(2)
    await store().editTransfer(transfer.id, { ...input, source_total: 1600, amount: 1550, fee: 10 })
    expect(store().transactions.find((t) => t.transfer_direction === 'out')?.amount).toBe(160000)
    expect(store().transactions.find((t) => t.transfer_direction === 'in')?.amount).toBe(155000)
    await store().unlinkTransfer(transfer.id)
    expect(store().transfers).toHaveLength(0)
    expect(store().transactions.map((t) => t.nature).sort()).toEqual(['consumption', 'earnings'])
    const linked = await store().linkAsTransfer({ outTxId: store().transactions.find((t) => t.type === 'expense')!.id,
      inTxId: store().transactions.find((t) => t.type === 'income')!.id, policy: 'custom_fee', feeMinor: 500 })
    await store().editTransfer(linked.id, { ...input, request_id: undefined, source_total: 1700, amount: 1600 })
    await store().unlinkTransfer(linked.id)
    expect(store().transactions.find((t) => t.type === 'expense')?.amount).toBe(160000)
    expect(store().transactions.find((t) => t.type === 'income')?.amount).toBe(155000)
    const relinked = await store().linkAsTransfer({ outTxId: store().transactions.find((t) => t.type === 'expense')!.id,
      inTxId: store().transactions.find((t) => t.type === 'income')!.id, policy: 'fx_spread' })
    await store().deleteTransaction(store().transactions.find((t) => t.transfer_id === relinked.id)!.id)
    expect(store().transactions).toHaveLength(0)
    expect(store().transfers).toHaveLength(0)

    const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => { throw new DOMException('Sin espacio', 'QuotaExceededError') })
    await expect(store().addTransfer({ ...input, request_id: 'tr-failure' })).rejects.toThrow()
    put.mockRestore()
    expect(store().transactions).toHaveLength(0)

    const db = new Dexie('finly-books')
    db.version(1).stores({ books: 'key' })
    const table = db.table('books')
    const saved = await table.get('finly-local-storage-data')
    await table.put({ ...saved, revision: saved.revision + 1 })
    await expect(store().addTransfer({ ...input, request_id: 'tr-conflict' })).rejects.toThrow('otra pestaña')
    expect(store().transactions).toHaveLength(0)
    expect((await table.get('finly-local-storage-data')).value).toBe(saved.value)
    db.close()
  })
})
