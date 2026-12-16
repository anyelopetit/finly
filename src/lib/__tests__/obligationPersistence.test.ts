import 'fake-indexeddb/auto'
import { describe, expect, it, vi } from 'vitest'
import Dexie from 'dexie'
import { createEmptyWorkspace } from '@/lib/emptyData'
import { obligationPosition } from '@/lib/obligations'
import { sumIncome } from '@/lib/calculations'
import { calculateAccountPositions } from '@/lib/accounts'
import { parseWorkspaceBackup } from '@/lib/workspaceBackup'
import type { Account, CreateObligationInput } from '@/types'

const date = '2026-12-16'
const fx = { usd: 100, usdt: 110, eur: 120 }
const account: Account = { id: 'a', user_id: 'u', name: 'Cuenta', provider: '', type: 'cash', currency: 'USD',
  initial_balance: 100000, color: '', icon: '', created_at: date, updated_at: date }
const input: CreateObligationInput = { requestId: 'create', kind: 'payable', counterparty: 'Compra', currency: 'USD',
  principalMinor: 8000, expectedTotalMinor: 8000, installments: [{ amountMinor: 2667, dueDate: date },
    { amountMinor: 2667, dueDate: date }, { amountMinor: 2666, dueDate: null }] }

describe('persistencia de obligaciones', () => {
  it('guarda, edita, abona y revierte atómicamente ante reintentos, cuotas y conflictos', async () => {
    const { useDataStore, replaceWorkspace } = await import('@/store/dataStore')
    await useDataStore.persist.rehydrate()
    await replaceWorkspace({ ...createEmptyWorkspace(), accounts: [account] })
    const store = useDataStore.getState
    const o = await store().createObligation(input)
    expect((await store().createObligation(input)).id).toBe(o.id)
    expect(store().transactions).toHaveLength(0)
    await store().updateObligationSchedule(o.id, o.installments.map((i) => ({ ...i, dueDate: '2027-01-01' })), 'edit')
    const payment = { requestId: 'pay', obligationId: o.id, installmentId: o.installments[0].id,
      amountMinor: 1000, accountId: 'a', date, fx }
    await store().payObligation(payment)
    await store().payObligation(payment)
    expect(store().transactions).toHaveLength(1)
    expect(obligationPosition(store().obligations[0], store().obligationEvents).remainingMinor).toBe(7000)
    const backup = { ...createEmptyWorkspace(), accounts: [account], transactions: store().transactions,
      obligations: store().obligations, obligationEvents: store().obligationEvents }
    expect(parseWorkspaceBackup(JSON.stringify(backup)).obligationEvents).toHaveLength(1)
    expect(() => parseWorkspaceBackup(JSON.stringify({ ...backup, obligations: [] }))).toThrow()
    expect(() => store().deleteTransaction(store().transactions[0].id)).toThrow()
    const previous = store().transactions
    const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => { throw new DOMException('Sin espacio', 'QuotaExceededError') })
    await expect(store().reverseObligationPayment('pay')).rejects.toThrow()
    put.mockRestore()
    expect(store().transactions).toBe(previous)
    await store().reverseObligationPayment('pay')
    expect(store().transactions).toHaveLength(0)
    expect(obligationPosition(store().obligations[0], store().obligationEvents).remainingMinor).toBe(8000)
    await expect(store().payObligation(payment)).rejects.toThrow('revertido')
    const receivable = await store().createObligation({ ...input, requestId: 'receivable', kind: 'receivable',
      principalMinor: 8500, expectedTotalMinor: 10000, installments: [{ amountMinor: 10000, dueDate: null }] })
    const collect = { obligationId: receivable.id, installmentId: receivable.installments[0].id, accountId: 'a', date, fx }
    await store().payObligation({ ...collect, requestId: 'first', amountMinor: 5000 })
    await store().payObligation({ ...collect, requestId: 'second', amountMinor: 4000 })
    expect(sumIncome(store().transactions)).toBe(500)
    await store().reverseObligationPayment('first')
    expect(sumIncome(store().transactions)).toBe(0)
    expect(obligationPosition(receivable, store().obligationEvents).remainingMinor).toBe(6000)
    expect(calculateAccountPositions(store().accounts, store().transactions).a.ledgerBalance).toBe(104000)
    await store().writeOffObligation(receivable.id, 'loss', date, fx)
    expect(obligationPosition(receivable, store().obligationEvents).remainingMinor).toBe(0)
    await store().reverseObligationPayment('loss')
    expect(obligationPosition(receivable, store().obligationEvents).remainingMinor).toBe(6000)
    await store().reverseObligationPayment('second')
    expect(store().transactions).toHaveLength(0)

    const db = new Dexie('finly-books')
    db.version(1).stores({ books: 'key' })
    const table = db.table('books')
    const saved = await table.get('finly-local-storage-data')
    await table.put({ ...saved, revision: saved.revision + 1 })
    await expect(store().payObligation({ ...payment, requestId: 'conflict' })).rejects.toThrow('otra pestaña')
    expect(store().transactions).toHaveLength(0)
    expect((await table.get('finly-local-storage-data')).value).toBe(saved.value)
    db.close()
  })
})
