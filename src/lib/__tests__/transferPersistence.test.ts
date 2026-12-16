import 'fake-indexeddb/auto'
import { describe, expect, it, vi } from 'vitest'
import Dexie from 'dexie'
import { createEmptyWorkspace } from '@/lib/emptyData'
import { calculateAccountPositions } from '@/lib/accounts'
import { sumExpenses, sumIncome } from '@/lib/calculations'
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
  it('mantiene saldos y comisiones bajo una ráfaga de reintentos, ediciones y eliminaciones', async () => {
    const { useDataStore, replaceWorkspace } = await import('@/store/dataStore')
    await useDataStore.persist.rehydrate()
    const accounts = [{ ...account('a', 'USD'), initial_balance: 2000000 }, { ...account('b', 'USD'), initial_balance: 0 }]
    await replaceWorkspace({ ...createEmptyWorkspace(), accounts })
    const store = useDataStore.getState
    const requests = Array.from({ length: 60 }, (_, i) => ({ ...input, request_id: `burst-${i}`, amount: 100, source_total: 105, fee: 5 }))
    const results = await Promise.all([...requests, ...requests].map((request) => store().addTransfer(request)))
    expect(new Set(results.map((transfer) => transfer.id)).size).toBe(60)
    await Promise.all(results.slice(30, 60).map((transfer) => store().editTransfer(transfer.id, {
      ...input, request_id: undefined, amount: 110, source_total: 120, fee: 10,
    })))
    const remove = (ids: string[]) => Promise.all(ids.map((id) => {
      const leg = store().transactions.find((transaction) => transaction.transfer_id === id)!
      return store().deleteTransaction(leg.id)
    }))
    await remove(results.slice(0, 30).map((transfer) => transfer.id))
    await useDataStore.persist.rehydrate()
    expect(store().transfers).toHaveLength(30)
    expect(store().transactions).toHaveLength(60)
    expect(calculateAccountPositions(accounts, store().transactions)).toMatchObject({
      a: { ledgerBalance: 1640000, availableBalance: 1640000 },
      b: { ledgerBalance: 330000, availableBalance: 330000 },
    })
    expect(sumExpenses(store().transactions)).toBe(30000)
    expect(sumIncome(store().transactions)).toBe(0)
    await remove(store().transfers.map((transfer) => transfer.id))
    expect(store().transactions).toHaveLength(0)
    expect(calculateAccountPositions(accounts, store().transactions).a.availableBalance).toBe(2000000)
    expect(calculateAccountPositions(accounts, store().transactions).b.availableBalance).toBe(0)
  }, 60000)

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
