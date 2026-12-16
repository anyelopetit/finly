import Dexie, { type Table } from 'dexie'
import type { StateStorage } from 'zustand/middleware'
import { calculateAccountBalances } from '@/lib/accounts'
import { normalizeTransaction } from '@/lib/transactionNature'
import type { Account, Transaction } from '@/types'

interface StoredBook {
  key: string
  value: string
}

class BookDatabase extends Dexie {
  books!: Table<StoredBook, string>

  constructor() {
    super('finly-books')
    this.version(1).stores({ books: 'key' })
  }
}

const database = new BookDatabase()
let recoveryRequired = false
let migrationPending = false

async function openBookDatabase() {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    await Promise.race([
      database.open(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Otra pestaña está bloqueando el libro')), 5000)
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

function verifyMigration(original: { state: Record<string, any>; version: number }, next: { state: Record<string, any> }) {
  const before = original.state
  const after = next.state
  const major = original.version < 4 && before.moneyUnit !== 'minor'
  const fields: Record<string, string[]> = {
    accounts: ['initial_balance', 'currency'],
    transactions: ['amount', 'equivalent_amount', 'account_id', 'transfer_id', 'transfer_direction',
      'linked_transaction_id', 'obligation_id', 'exchange_rate', 'market_rate', 'exchange_rate_date'],
    transfers: ['amount_out', 'amount_in', 'fee_amount', 'from_account_id', 'to_account_id', 'exchange_rate', 'market_rate'],
    categories: [], goals: ['target_amount'], debts: ['initial_amount'],
  }
  const monetary = new Set(['initial_balance', 'amount', 'equivalent_amount', 'target_amount', 'initial_amount'])
  for (const [collection, properties] of Object.entries(fields)) {
    const previous = before[collection] || []
    const current = after[collection] || []
    if (!Array.isArray(previous) || !Array.isArray(current) ||
      (collection !== 'categories' && previous.length !== current.length) ||
      new Set(current.map((item) => item.id)).size !== current.length) {
      throw new Error('La migración no conserva los recuentos del libro original')
    }
    for (const item of previous) {
      const match = current.find((entry) => entry.id === item.id)
      if (!match || properties.some((field) => {
        const expected = major && monetary.has(field) && item[field] != null
          ? Math.round(Number(item[field]) * 100) : item[field]
        return (match[field] ?? null) !== (expected ?? null)
      })) throw new Error('La migración no conserva los datos del libro original')
    }
  }
  const accounts = (before.accounts || []).map((a: Account) => ({
    ...a, initial_balance: major ? Math.round(a.initial_balance * 100) : a.initial_balance,
  })) as Account[]
  const transactions = (before.transactions || []).map((t: Transaction) => normalizeTransaction({
    ...t, amount: major ? Math.round(t.amount * 100) : t.amount,
  })) as Transaction[]
  const migrated = (after.transactions || []) as Transaction[]
  for (const tx of migrated) {
    if (tx.account_id && !accounts.some((a) => a.id === tx.account_id)) throw new Error('Hay movimientos sin cuenta válida')
    if (tx.transfer_id && !(after.transfers || []).some((t: { id: string }) => t.id === tx.transfer_id)) throw new Error('Hay transferencias incompletas')
    if (tx.nature === 'refund' && !migrated.some((t) => t.id === tx.linked_transaction_id && t.type === 'expense')) throw new Error('Hay reembolsos sin gasto original')
  }
  const oldBalances = calculateAccountBalances(accounts, transactions)
  const newBalances = calculateAccountBalances(after.accounts || [], migrated)
  if (Object.keys(oldBalances).some((id) => oldBalances[id] !== newBalances[id])) {
    throw new Error('Los saldos cambiaron durante la migración')
  }
}

export const workspaceStorage: StateStorage = {
  async getItem(key) {
    await openBookDatabase()
    const stored = await database.books.get(key)
    if (stored) {
      JSON.parse(stored.value)
      return stored.value
    }

    const legacy = window.localStorage.getItem(key)
    if (!legacy) return null
    try {
      const parsed = JSON.parse(legacy)
      migrationPending = true
      if (!window.localStorage.getItem('finly-real-data-backup')) {
        window.localStorage.setItem('finly-real-data-backup', JSON.stringify({
          ...parsed.state,
          ...(parsed.version >= 4 ? { moneyUnit: 'minor' } : {}),
        }))
      }
      await database.books.put({ key: `${key}-legacy-backup`, value: legacy })
      return legacy
    } catch (error) {
      recoveryRequired = true
      window.localStorage.setItem(`finly-storage-recovery-${Date.now()}`, legacy)
      throw error
    }
  },
  async setItem(key, value) {
    if (recoveryRequired) return
    let migrating = false
    try {
      await database.transaction('rw', database.books, async () => {
      const backup = await database.books.get(`${key}-legacy-backup`)
      const current = await database.books.get(key)
      const next = JSON.parse(value)
      if (!current && backup) {
        migrating = true
        try {
          verifyMigration(JSON.parse(backup.value), next)
        } catch (error) {
          recoveryRequired = true
          throw error
        }
      }
      await database.books.put({ key, value })
      })
      migrationPending = false
      window.dispatchEvent(new Event('finly-book-saved'))
    } catch (error) {
      if (migrating || migrationPending) throw error
      window.dispatchEvent(new Event('finly-book-save-failed'))
    }
  },
  async removeItem(key) {
    await database.books.delete(key)
  },
}

export async function readStoredRecovery() {
  await openBookDatabase()
  return (await database.books.get('finly-local-storage-data'))?.value ?? null
}

export async function readPreviousWorkspaceBackup(): Promise<unknown | null> {
  await openBookDatabase()
  const backups = await database.books.where('key').startsWith('finly-local-storage-data-backup-').toArray()
  const latest = backups.sort((a, b) => b.key.localeCompare(a.key))[0]
  if (!latest) return null
  const saved = JSON.parse(latest.value)
  return { ...saved.state, schemaVersion: saved.version, moneyUnit: 'minor' }
}

export async function replaceStoredWorkspace(key: string, value: string) {
  await database.transaction('rw', database.books, async () => {
    const current = await database.books.get(key)
    if (current) await database.books.put({ key: `${key}-backup-${Date.now()}`, value: current.value })
    await database.books.put({ key, value })
  })
}
