import 'fake-indexeddb/auto'
import { describe, expect, it, vi } from 'vitest'
import { createWorkspaceBackup, parseWorkspaceBackup } from '@/lib/workspaceBackup'
import { validateTransactionChange } from '@/lib/transactionNature'
import type { Transaction } from '@/types'
import { financialFixture, fixtureFx } from './financialFixture'
import { calculateAccountPositions } from '@/lib/accounts'
import { getAnalyticsFinancials } from '@/lib/calculations'
import Dexie from 'dexie'

const stamp = '2026-01-01T00:00:00Z'
const transaction: Transaction = {
  id: 'expense', user_id: 'test', type: 'expense', nature: 'consumption', settlement_status: 'settled',
  amount: 10000, currency: 'USD', account_id: 'a', category_id: 'cat', description: null,
  date: '2026-01-01', exchange_rate: 930, market_rate: 1066.89, created_at: stamp, updated_at: stamp,
}
const backup = {
  schemaVersion: 5, moneyUnit: 'minor', profile: { id: 'test', display_name: '', email: '', primary_currency: 'USD',
    initial_balance_usd: 0, initial_balance_ves: 0, tracking_start_date: '2026-01-01', created_at: stamp, updated_at: stamp },
  accounts: (['USD', 'USDT', 'VES'] as const).map((currency, i) => ({
    id: ['a', 'b', 'c'][i], currency, initial_balance: i === 0 ? 50000 : 0, name: currency, user_id: 'test',
    provider: 'Prueba', type: 'cash', icon: 'Wallet', color: '#000000', created_at: stamp, updated_at: stamp,
  })),
  categories: [{ id: 'cat', name: 'Prueba', group: 'expense', user_id: null, icon: 'Tag', color: '#000000', created_at: stamp }],
  transactions: [transaction], transfers: [], goals: [], debts: [],
}

describe('respaldo y reglas de movimientos', () => {
  it('restaura datos multimoneda y cotizaciones históricas, incluso con BOM legado', () => {
    const restored = parseWorkspaceBackup('\uFEFF' + JSON.stringify(backup))
    expect(restored.accounts).toHaveLength(3)
    expect(restored.transactions[0]).toEqual(transaction)
  })

  it.each([
    ['JSON truncado', '{'],
    ['versión incompatible', JSON.stringify({ ...backup, schemaVersion: 6 })],
    ['identificadores duplicados', JSON.stringify({ ...backup, transactions: [transaction, transaction] })],
    ['cuenta inexistente', JSON.stringify({ ...backup, transactions: [{ ...transaction, account_id: 'missing' }] })],
    ['reembolso huérfano', JSON.stringify({ ...backup, transactions: [{ ...transaction, type: 'income', nature: 'refund' }] })],
  ])('rechaza %s antes de restaurar', (_name, raw) => {
    expect(() => parseWorkspaceBackup(raw)).toThrow()
  })

  it('rechaza reembolsos huérfanos y transiciones terminales', () => {
    const refund: Transaction = { ...transaction, id: 'refund', type: 'income', nature: 'refund', linked_transaction_id: 'expense' }
    expect(() => validateTransactionChange(refund, [transaction])).not.toThrow()
    expect(() => validateTransactionChange(refund, [])).toThrow()
    expect(() => validateTransactionChange({ ...transaction, settlement_status: 'pending' }, [transaction], transaction)).toThrow()
    const pending: Transaction = { ...transaction, settlement_status: 'pending' }
    expect(() => validateTransactionChange({ ...pending, settlement_status: 'cancelled' }, [pending], pending)).not.toThrow()
  })
})

describe('respaldo completo en IndexedDB', () => {
  it('restaura vínculos, saldos, tasas y análisis en un libro limpio', async () => {
    const { useDataStore, replaceWorkspace } = await import('@/store/dataStore')
    const { createEmptyWorkspace } = await import('@/lib/emptyData')
    const { useCurrencyStore } = await import('@/store')
    await useDataStore.persist.rehydrate()
    const book = financialFixture()
    const raw = JSON.stringify(createWorkspaceBackup(book))
    const restored = parseWorkspaceBackup(raw)
    await replaceWorkspace(createEmptyWorkspace())
    await replaceWorkspace(restored)
    const state = useDataStore.getState()
    expect(state.obligations).toEqual(book.obligations)
    expect(state.obligationEvents).toEqual(book.obligationEvents)
    expect(state.transfers).toEqual(book.transfers)
    expect(state.transactions).toEqual(book.transactions)
    expect(useCurrencyStore.getState().ratesHistory).toEqual(book.rateHistory)
    expect(calculateAccountPositions(state.accounts, state.transactions))
      .toEqual(calculateAccountPositions(book.accounts, book.transactions))
    expect(getAnalyticsFinancials(state.transactions, 'USD', fixtureFx))
      .toEqual(getAnalyticsFinancials(book.transactions, 'USD', fixtureFx))
    await useDataStore.persist.rehydrate()
    expect(useDataStore.getState().obligationEvents).toEqual(book.obligationEvents)
  })

  it('conserva el libro previo si el archivo está truncado o falla la escritura', async () => {
    const { useDataStore, replaceWorkspace } = await import('@/store/dataStore')
    const book = financialFixture()
    await replaceWorkspace(book)
    const before = useDataStore.getState().transactions
    expect(() => parseWorkspaceBackup('{"schemaVersion":5')).toThrow()
    const db = new Dexie('finly-books')
    db.version(1).stores({ books: 'key' })
    const table = db.table('books')
    const saved = await table.get('finly-local-storage-data')
    const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => {
      throw new DOMException('Sin espacio', 'QuotaExceededError')
    })
    try { await expect(replaceWorkspace({ ...book, transactions: [] })).rejects.toThrow() }
    finally { put.mockRestore() }
    expect(useDataStore.getState().transactions).toBe(before)
    expect((await table.get('finly-local-storage-data')).value).toBe(saved.value)
    db.close()
  })
})

describe('integridad al abrir copias y eliminar el libro', () => {
  it('rechaza una comisión de salida diferente aun cuando cuadra el débito', () => {
    const current = financialFixture()
    const out = current.transactions.find((t) => t.transfer_direction === 'out')!
    out.transfer_fee_minor = 50000
    expect(() => parseWorkspaceBackup(JSON.stringify(createWorkspaceBackup(current)))).toThrow('comisión')
  })

  it.each(['fecha-invalida', '2026-02-30', ''])('rechaza la fecha %s antes de restaurar', (date) => {
    const current = financialFixture()
    current.transactions[0].date = date
    expect(() => parseWorkspaceBackup(JSON.stringify(createWorkspaceBackup(current)))).toThrow()
  })

  it('conserva el libro ante un fallo y al reintentar retira copias internas y borradores', async () => {
    const { useDataStore, replaceWorkspace } = await import('@/store/dataStore')
    const { readPreviousWorkspaceBackup } = await import('@/store/workspaceStorage')
    const current = financialFixture()
    await replaceWorkspace(current)
    await replaceWorkspace(current)
    const oldKeys = ['finly-migration-backup-v4', 'finly-local-storage-data', 'finly-storage-recovery-123', 'finly-android-movement-draft-v1']
    for (const key of oldKeys) localStorage.setItem(key, 'ejemplo')
    const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => {
      throw new DOMException('Sin espacio', 'QuotaExceededError')
    })
    try { await expect(useDataStore.getState().clearAllData()).rejects.toThrow('No hay espacio') }
    finally { put.mockRestore() }
    expect(await readPreviousWorkspaceBackup()).not.toBeNull()
    expect(useDataStore.getState().transactions).toEqual(current.transactions)
    await useDataStore.getState().clearAllData()
    await useDataStore.persist.rehydrate()
    expect(useDataStore.getState().accounts).toHaveLength(0)
    expect(await readPreviousWorkspaceBackup()).toBeNull()
    for (const key of oldKeys) expect(localStorage.getItem(key)).toBeNull()
  })
})
