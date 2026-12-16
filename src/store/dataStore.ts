import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type {
  Account,
  Category,
  CreateAccountInput,
  CreateCategoryInput,
  CreateDebtInput,
  CreateGoalInput,
  CreateTransactionInput,
  CreateTransferInput,
  Debt,
  Goal,
  Profile,
  Transaction,
  Transfer,
  ExchangeRateRecord,
} from '@/types'
import { useCurrencyStore } from '@/store'
import { toMinor } from '@/lib/money'
import { convertMinor, normalizeRate } from '@/lib/fx'
import { defaultNature, normalizeTransaction, validateTransactionChange } from '@/lib/transactionNature'
import { replaceStoredWorkspace, workspaceStorage } from '@/store/workspaceStorage'
import {
  DEMO_ACCOUNTS,
  DEMO_CATEGORIES,
  DEMO_DEBTS,
  DEMO_GOALS,
  DEMO_PROFILE,
  DEMO_TRANSACTIONS,
} from '@/lib/demoData'
import {
  createEmptyProfile,
  createEmptyWorkspace,
  createSystemCategories,
  type WorkspaceData,
} from '@/lib/emptyData'

const REAL_DATA_BACKUP_KEY = 'finly-real-data-backup'
const LAST_ACCOUNT_KEY = 'finly-last-account'
const TRANSFER_CATEGORY_ID = 'transfer'
let realWorkspaceInDemo: WorkspaceData | null = null

function restoreRateHistory(rateHistory: ExchangeRateRecord[]) {
  const latest = (currency: ExchangeRateRecord['currency']) => rateHistory
    .filter((rate) => rate.currency === currency)
    .reduce<ExchangeRateRecord | undefined>((best, rate) => !best || rate.fetched_at > best.fetched_at ? rate : best, undefined)
  const usd = latest('USD')
  const eur = latest('EUR')
  const usdt = latest('USDT')
  useCurrencyStore.setState({
    ratesHistory: rateHistory,
    ...(usd ? {
      exchangeRate: usd.price, effectiveDate: usd.effective_date,
      source: usd.source === 'MANUAL' ? 'MANUAL' : 'BCV',
    } : {}),
    ...(eur ? { eurRate: eur.price } : {}),
    ...(usdt ? { usdtRate: usdt.price } : {}),
  })
}

interface DataState {
  profile: Profile
  accounts: Account[]
  categories: Category[]
  transactions: Transaction[]
  transfers: Transfer[]
  goals: Goal[]
  debts: Debt[]
  rateHistory?: ExchangeRateRecord[]
  isDemoMode: boolean

  // Account Actions
  addAccount: (input: CreateAccountInput) => Account
  updateAccount: (id: string, updates: Partial<Account>) => void
  deleteAccount: (id: string) => void

  // Category Actions
  addCategory: (input: CreateCategoryInput) => Category

  // Transaction Actions
  addTransaction: (input: CreateTransactionInput) => Transaction
  deleteTransaction: (id: string) => void
  updateTransaction: (id: string, updates: Partial<Transaction>) => void

  // Transfer Actions
  addTransfer: (input: CreateTransferInput) => Transfer
  deleteTransfer: (id: string) => void

  // Goal Actions
  addGoal: (input: CreateGoalInput) => Goal
  addGoalContribution: (goalId: string, amount: number, note?: string) => void
  deleteGoal: (id: string) => void

  // Debt Actions
  addDebt: (input: CreateDebtInput) => Debt
  addDebtPayment: (debtId: string, amount: number, note?: string) => void
  deleteDebt: (id: string) => void

  // Profile & Reset Actions
  updateProfile: (updates: Partial<Profile>) => void
  setDemoMode: (enabled: boolean) => void
  resetToDemoData: () => void
  clearAllData: () => void
}

const demoWorkspace = (): WorkspaceData => ({
  profile: DEMO_PROFILE,
  accounts: DEMO_ACCOUNTS,
  categories: DEMO_CATEGORIES,
  transactions: DEMO_TRANSACTIONS,
  transfers: [],
  goals: DEMO_GOALS,
  debts: DEMO_DEBTS,
})

const snapshotWorkspace = (state: DataState): WorkspaceData => ({
  profile: state.profile,
  accounts: state.accounts,
  categories: state.categories,
  transactions: state.transactions,
  transfers: state.transfers,
  goals: state.goals,
  debts: state.debts,
  rateHistory: useCurrencyStore.getState().ratesHistory,
})

/** Converts a legacy (major units) workspace into the current minor-unit model. */
const migrateWorkspaceToMinor = (workspace: WorkspaceData): WorkspaceData => ({
  ...workspace,
  accounts: (workspace.accounts || []).map((account) => ({
    ...account,
    initial_balance: Math.round((Number(account.initial_balance) || 0) * 100),
  })),
  transactions: (workspace.transactions || []).map((transaction) => ({
    ...transaction,
    amount: Math.round((Number(transaction.amount) || 0) * 100),
    equivalent_amount:
      transaction.equivalent_amount === undefined
        ? undefined
        : Math.round((Number(transaction.equivalent_amount) || 0) * 100),
  })),
  transfers: workspace.transfers || [],
  goals: (workspace.goals || []).map((goal) => ({
    ...goal,
    target_amount: Math.round((Number(goal.target_amount) || 0) * 100),
    contributions: (goal.contributions || []).map((contribution) => ({
      ...contribution,
      amount: Math.round((Number(contribution.amount) || 0) * 100),
    })),
  })),
  debts: (workspace.debts || []).map((debt) => ({
    ...debt,
    initial_amount: Math.round((Number(debt.initial_amount) || 0) * 100),
    payments: (debt.payments || []).map((payment) => ({
      ...payment,
      amount: Math.round((Number(payment.amount) || 0) * 100),
    })),
  })),
})

const readWorkspaceBackup = (): WorkspaceData | null => {
  if (typeof window === 'undefined') return null
  const raw = window.localStorage.getItem(REAL_DATA_BACKUP_KEY)
  if (!raw) return null

  try {
    const parsed = JSON.parse(raw) as Partial<WorkspaceData> & { moneyUnit?: string }
    const workspace: WorkspaceData = {
      profile: parsed.profile ?? createEmptyProfile(),
      accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
      categories:
        Array.isArray(parsed.categories) && parsed.categories.length > 0
          ? parsed.categories
          : createSystemCategories(),
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      transfers: Array.isArray(parsed.transfers) ? parsed.transfers : [],
      goals: Array.isArray(parsed.goals) ? parsed.goals : [],
      debts: Array.isArray(parsed.debts) ? parsed.debts : [],
    }
    // Backups created before v4 stored major units.
    return parsed.moneyUnit === 'minor' ? workspace : migrateWorkspaceToMinor(workspace)
  } catch {
    return null
  }
}

const clearWorkspaceStorageKeys = () => {
  if (typeof window === 'undefined') return
  window.localStorage.removeItem(LAST_ACCOUNT_KEY)
}

export const useDataStore = create<DataState>()(
  persist(
    (set, get) => ({
      // R7: the default workspace is empty. Demo data is an explicit switch in
      // Ajustes, never a silent first-run seed.
      ...createEmptyWorkspace(),
      isDemoMode: false,

      addAccount: (input) => {
        const nowIso = new Date().toISOString()
        const isFirst = get().accounts.length === 0
        const newAccount: Account = {
          id: `acc-${Date.now()}`,
          user_id: get().profile.id,
          name: input.name.trim(),
          provider: input.provider.trim(),
          type: input.type,
          currency: input.currency,
          initial_balance: toMinor(input.initial_balance),
          color: input.color || '#5D39AE',
          icon: input.icon || 'Wallet',
          account_number: input.account_number?.trim() || null,
          is_primary: isFirst,
          created_at: nowIso,
          updated_at: nowIso,
        }

        set((state) => ({
          accounts: [...state.accounts, newAccount],
        }))

        return newAccount
      },

      updateAccount: (id, updates) => {
        set((state) => ({
          accounts: state.accounts.map((acc) =>
            acc.id === id ? { ...acc, ...updates, updated_at: new Date().toISOString() } : acc
          ),
        }))
      },

      deleteAccount: (id) => {
        set((state) => ({
          accounts: state.accounts.filter((acc) => acc.id !== id),
        }))
      },

      addCategory: (input) => {
        const nowIso = new Date().toISOString()
        const group = input.group || input.type || 'expense'
        const newCategory: Category = {
          id: `cat-${Date.now()}`,
          user_id: get().profile.id,
          name: input.name.trim(),
          group,
          type: group,
          icon: input.icon || 'Tag',
          color: input.color || '#5D39AE',
          budget_limit: input.budget_limit ? toMinor(input.budget_limit) : null,
          subcategories: input.subcategories || [],
          tags: input.tags || [],
          created_at: nowIso,
        }

        set((state) => ({
          categories: [...state.categories, newCategory],
        }))

        return newCategory
      },

      addTransaction: (input) => {
        const categories = get().categories
        const category = categories.find((c) => c.id === input.category_id)
        const nowIso = new Date().toISOString()
        const currencyState = useCurrencyStore.getState()
        const fx = {
          usd: normalizeRate(currencyState.exchangeRate) || 1,
          usdt: normalizeRate(currencyState.usdtRate) || 1,
        }

        const appliedRate = normalizeRate(input.exchange_rate) || fx.usd
        const appliedMarketRate = normalizeRate(input.market_rate) || fx.usdt
        const appliedSource = input.exchange_rate_source || currencyState.source || 'BCV'
        const appliedDate =
          input.exchange_rate_date || currencyState.effectiveDate || nowIso.split('T')[0]

        const amountMinor = Math.round(Number(input.amount))

        const otherCurrency = input.currency === 'USD' ? 'VES' : 'USD'
        const equivalentAmount =
          input.equivalent_amount ??
          convertMinor(amountMinor, input.currency, otherCurrency, {
            usd: appliedRate,
            usdt: appliedMarketRate,
          })

        const newTx: Transaction = {
          id: `tx-${Date.now()}`,
          user_id: get().profile.id,
          type: input.type,
          nature: input.nature ?? defaultNature(input.type),
          settlement_status: input.settlement_status ?? 'settled',
          linked_transaction_id: input.linked_transaction_id,
          obligation_id: input.obligation_id,
          budget_pool: input.budget_pool,
          amount: amountMinor,
          currency: input.currency,
          account_id: input.account_id || null,
          subcategory: input.subcategory || null,
          tags: input.tags || [],
          category_id: input.category_id,
          category: category,
          description: input.description || category?.name || 'Movimiento',
          date: input.date,
          exchange_rate: appliedRate,
          market_rate: appliedMarketRate,
          exchange_rate_source: appliedSource,
          exchange_rate_date: appliedDate,
          equivalent_amount: equivalentAmount,
          created_at: nowIso,
          updated_at: nowIso,
        }

        validateTransactionChange(newTx, get().transactions)
        set((state) => ({
          transactions: [newTx, ...state.transactions],
        }))

        return newTx
      },

      deleteTransaction: (id) => {
        const target = get().transactions.find((transaction) => transaction.id === id)
        if (!target) return
        if (get().transactions.some((t) => t.nature === 'refund' && t.linked_transaction_id === id)) {
          throw new Error('Reasigna los reembolsos antes de eliminar el gasto original')
        }

        // Deleting one leg of a transfer must remove the whole operation.
        if (target.transfer_id) {
          get().deleteTransfer(target.transfer_id)
          return
        }

        set((state) => ({
          transactions: state.transactions.filter((t) => t.id !== id),
        }))
      },

      updateTransaction: (id, updates) => {
        const current = get().transactions.find((t) => t.id === id)
        // Transfer legs are immutable: editing one side would break the pair.
        if (!current || current.transfer_id) return

        validateTransactionChange({ ...current, ...updates }, get().transactions, current)

        const categories = get().categories
        set((state) => ({
          transactions: state.transactions.map((t) => {
            if (t.id === id) {
              const updated = { ...t, ...updates, updated_at: new Date().toISOString() }
              if (updates.category_id) {
                updated.category = categories.find((c) => c.id === updates.category_id)
              }
              return updated
            }
            return t
          }),
        }))
      },

      addTransfer: (input) => {
        const state = get()
        const from = state.accounts.find((account) => account.id === input.from_account_id)
        const to = state.accounts.find((account) => account.id === input.to_account_id)
        if (!from) throw new Error('La cuenta de origen no existe')
        if (!to) throw new Error('La cuenta de destino no existe')
        if (from.id === to.id) throw new Error('Elige dos cuentas distintas')

        const nowIso = new Date().toISOString()
        const currencyState = useCurrencyStore.getState()
        const fx = {
          usd: normalizeRate(input.exchange_rate) || normalizeRate(currencyState.exchangeRate) || 1,
          usdt: normalizeRate(input.market_rate) || normalizeRate(currencyState.usdtRate) || 1,
        }

        const amountIn = toMinor(input.amount)
        if (!amountIn || amountIn <= 0) throw new Error('Ingresa un monto mayor a 0')

        const feeMinor = toMinor(input.fee || 0)
        const amountOut = convertMinor(amountIn, to.currency, from.currency, fx)
        const sourceTotal = amountOut + feeMinor

        const transferId = `tr-${Date.now()}`
        const rateDate =
          input.exchange_rate_date || currencyState.effectiveDate || nowIso.split('T')[0]

        const transfer: Transfer = {
          id: transferId,
          user_id: state.profile.id,
          from_account_id: from.id,
          to_account_id: to.id,
          amount_out: amountOut,
          currency_out: from.currency,
          amount_in: amountIn,
          currency_in: to.currency,
          fee_amount: feeMinor,
          exchange_rate: fx.usd,
          market_rate: fx.usdt,
          exchange_rate_source: input.exchange_rate_source || currencyState.source || 'BCV',
          exchange_rate_date: rateDate,
          note: input.note?.trim() || null,
          date: input.date,
          created_at: nowIso,
          updated_at: nowIso,
        }

        const base = {
          user_id: state.profile.id,
          category_id: TRANSFER_CATEGORY_ID,
          tags: [],
          date: input.date,
          exchange_rate: fx.usd,
          market_rate: fx.usdt,
          exchange_rate_source: transfer.exchange_rate_source,
          exchange_rate_date: rateDate,
          transfer_id: transferId,
          created_at: nowIso,
          updated_at: nowIso,
        }

        const outLeg: Transaction = {
          ...base,
          id: `tx-${transferId}-out`,
          type: 'expense',
          nature: 'internal_transfer',
          settlement_status: 'settled',
          transfer_fee_minor: feeMinor,
          amount: sourceTotal,
          currency: from.currency,
          account_id: from.id,
          description: input.note?.trim() || `Transferencia a ${to.name}`,
          transfer_direction: 'out',
          equivalent_amount: convertMinor(sourceTotal, from.currency, from.currency === 'VES' ? 'USD' : 'VES', fx),
        }

        const inLeg: Transaction = {
          ...base,
          id: `tx-${transferId}-in`,
          type: 'income',
          nature: 'internal_transfer',
          settlement_status: 'settled',
          amount: amountIn,
          currency: to.currency,
          account_id: to.id,
          description: input.note?.trim() || `Transferencia desde ${from.name}`,
          transfer_direction: 'in',
          equivalent_amount: convertMinor(amountIn, to.currency, to.currency === 'VES' ? 'USD' : 'VES', fx),
        }

        // One logical write: transfer + both legs.
        set((s) => ({
          transfers: [transfer, ...s.transfers],
          transactions: [inLeg, outLeg, ...s.transactions],
        }))

        return transfer
      },

      deleteTransfer: (id) => {
        set((state) => ({
          transfers: state.transfers.filter((transfer) => transfer.id !== id),
          transactions: state.transactions.filter((transaction) => transaction.transfer_id !== id),
        }))
      },

      addGoal: (input) => {
        const nowIso = new Date().toISOString()
        const newGoal: Goal = {
          id: `goal-${Date.now()}`,
          user_id: get().profile.id,
          name: input.name,
          emoji: input.emoji || '🎯',
          target_amount: toMinor(input.target_amount),
          currency: input.currency,
          deadline: input.deadline || null,
          created_at: nowIso,
          updated_at: nowIso,
          contributions: [],
        }

        set((state) => ({
          goals: [...state.goals, newGoal],
        }))

        return newGoal
      },

      addGoalContribution: (goalId, amount, note) => {
        const nowIso = new Date().toISOString()
        const nowFormatted = new Date().toISOString().split('T')[0]
        const state = get()
        const targetGoal = state.goals.find((g) => g.id === goalId)
        if (!targetGoal) return

        const contribution = {
          id: `gc-${Date.now()}`,
          goal_id: goalId,
          user_id: state.profile.id,
          amount: toMinor(amount),
          currency: targetGoal.currency,
          note: note || 'Aporte a meta',
          date: nowFormatted,
          created_at: nowIso,
        }

        set((s) => ({
          goals: s.goals.map((g) =>
            g.id === goalId
              ? {
                  ...g,
                  contributions: [...(g.contributions || []), contribution],
                  updated_at: nowIso,
                }
              : g
          ),
        }))
      },

      deleteGoal: (id) => {
        set((state) => ({
          goals: state.goals.filter((g) => g.id !== id),
        }))
      },

      addDebt: (input) => {
        const nowIso = new Date().toISOString()
        const newDebt: Debt = {
          id: `debt-${Date.now()}`,
          user_id: get().profile.id,
          name: input.name,
          initial_amount: toMinor(input.initial_amount),
          currency: input.currency,
          creditor: input.creditor || null,
          due_date: input.due_date || null,
          created_at: nowIso,
          updated_at: nowIso,
          payments: [],
        }

        set((state) => ({
          debts: [...state.debts, newDebt],
        }))

        return newDebt
      },

      addDebtPayment: (debtId, amount, note) => {
        const nowIso = new Date().toISOString()
        const nowFormatted = new Date().toISOString().split('T')[0]
        const state = get()
        const targetDebt = state.debts.find((d) => d.id === debtId)
        if (!targetDebt) return

        const payment = {
          id: `dp-${Date.now()}`,
          debt_id: debtId,
          user_id: state.profile.id,
          amount: toMinor(amount),
          currency: targetDebt.currency,
          note: note || 'Abono a deuda',
          date: nowFormatted,
          created_at: nowIso,
        }

        set((s) => ({
          debts: s.debts.map((d) =>
            d.id === debtId
              ? {
                  ...d,
                  payments: [...(d.payments || []), payment],
                  updated_at: nowIso,
                }
              : d
          ),
        }))
      },

      deleteDebt: (id) => {
        set((state) => ({
          debts: state.debts.filter((d) => d.id !== id),
        }))
      },

      updateProfile: (updates) => {
        set((state) => ({
          profile: { ...state.profile, ...updates, updated_at: new Date().toISOString() },
        }))
      },

      setDemoMode: (enabled) => {
        const state = get()
        if (enabled === state.isDemoMode) return

        if (enabled) {
          realWorkspaceInDemo = snapshotWorkspace(state)
          clearWorkspaceStorageKeys()
          set({ ...demoWorkspace(), isDemoMode: true })
          return
        }

        const backup = realWorkspaceInDemo ?? readWorkspaceBackup()
        realWorkspaceInDemo = null
        clearWorkspaceStorageKeys()
        set({ ...(backup ?? createEmptyWorkspace()), isDemoMode: false })
      },

      resetToDemoData: () => {
        if (get().isDemoMode) {
          set({ ...demoWorkspace(), isDemoMode: true })
          return
        }
        get().setDemoMode(true)
      },

      clearAllData: () => {
        if (typeof window !== 'undefined') {
          window.localStorage.removeItem(REAL_DATA_BACKUP_KEY)
        }
        clearWorkspaceStorageKeys()
        realWorkspaceInDemo = null
        set({ ...createEmptyWorkspace(), isDemoMode: false })
      },
    }),
    {
      name: 'finly-local-storage-data',
      storage: createJSONStorage(() => workspaceStorage),
      skipHydration: true,
      version: 5,
      partialize: (state) => ({
        ...state,
        ...(state.isDemoMode && realWorkspaceInDemo ? realWorkspaceInDemo : {}),
        isDemoMode: state.isDemoMode && realWorkspaceInDemo ? false : state.isDemoMode,
        rateHistory: useCurrencyStore.getState().ratesHistory,
      }),
      onRehydrateStorage: () => (state, error) => {
        if (!error && state?.rateHistory) restoreRateHistory(state.rateHistory)
        if (!error && state?.isDemoMode) realWorkspaceInDemo = readWorkspaceBackup()
      },
      migrate: (persistedState: any, version: number) => {
        if (!persistedState) return persistedState

        // Never migrate in place without a recoverable copy of the raw state.
        if (typeof window !== 'undefined') {
          try {
            window.localStorage.setItem(
              `finly-migration-backup-v${version}`,
              JSON.stringify(persistedState)
            )
          } catch {
            // Storage full: continue, the app still works with the migrated state.
          }
        }

        if (typeof persistedState.isDemoMode !== 'boolean') {
          // Compatibilidad: los datos locales anteriores a este interruptor
          // eran el set de demostración de Ana.
          persistedState.isDemoMode =
            persistedState.profile?.id === 'user-demo-1' &&
            Array.isArray(persistedState.transactions) &&
            persistedState.transactions.length > 0
        }

        if (!Array.isArray(persistedState.transfers)) {
          persistedState.transfers = []
        }

        // v3 → v4: monetary fields moved from major units to integer minor units.
        if (version < 4 && persistedState.moneyUnit !== 'minor') {
          const migrated = migrateWorkspaceToMinor({
            profile: persistedState.profile,
            accounts: persistedState.accounts,
            categories: persistedState.categories,
            transactions: persistedState.transactions,
            transfers: persistedState.transfers,
            goals: persistedState.goals,
            debts: persistedState.debts,
          })
          persistedState.accounts = migrated.accounts
          persistedState.transactions = migrated.transactions
          persistedState.goals = migrated.goals
          persistedState.debts = migrated.debts
          persistedState.moneyUnit = 'minor'
        }

        persistedState.transactions = (persistedState.transactions || []).map((transaction: Transaction) => {
          const normalized = normalizeTransaction(transaction)
          if (normalized.transfer_direction === 'out') {
            const transfer = persistedState.transfers.find((item: Transfer) => item.id === normalized.transfer_id)
            return { ...normalized, transfer_fee_minor: transfer?.fee_amount || 0 }
          }
          return normalized
        })
        persistedState.moneyUnit = 'minor'

        if (
          !Array.isArray(persistedState.categories) ||
          persistedState.categories.length === 0
        ) {
          persistedState.categories = createSystemCategories()
        }

        if (persistedState.isDemoMode) {
          if (
            !Array.isArray(persistedState.accounts) ||
            persistedState.accounts.length === 0
          ) {
            persistedState.accounts = DEMO_ACCOUNTS
          }
        } else if (!Array.isArray(persistedState.accounts)) {
          persistedState.accounts = []
        }

        return persistedState
      },
    }
  )
)

// ---------------------------------------------------------------------------
// Migration recovery
// The persist migration writes a raw copy of the previous state before touching
// it. If a user sees unexpected data after an update, this restores that copy.
// ---------------------------------------------------------------------------

const MIGRATION_BACKUP_PREFIX = 'finly-migration-backup-v'

const readMigrationBackup = (): { version: number; raw: Record<string, unknown> } | null => {
  if (typeof window === 'undefined') return null
  let best: { version: number; raw: Record<string, unknown> } | null = null

  for (let index = 0; index < window.localStorage.length; index++) {
    const key = window.localStorage.key(index)
    if (!key || !key.startsWith(MIGRATION_BACKUP_PREFIX)) continue
    const version = Number(key.slice(MIGRATION_BACKUP_PREFIX.length))
    if (!Number.isFinite(version)) continue
    if (best && best.version >= version) continue

    try {
      const raw = JSON.parse(window.localStorage.getItem(key) || 'null')
      if (raw && typeof raw === 'object') best = { version, raw }
    } catch {
      // Ignore corrupt backups and keep looking.
    }
  }

  return best
}

export const hasMigrationBackup = (): boolean => readMigrationBackup() !== null

export const restoreMigrationBackup = async (): Promise<boolean> => {
  const backup = readMigrationBackup()
  if (!backup) return false

  const persisted = backup.raw as Record<string, any>
  const originalWorkspace: WorkspaceData = {
    profile: persisted.profile ?? createEmptyProfile(),
    accounts: Array.isArray(persisted.accounts) ? persisted.accounts : [],
    categories:
      Array.isArray(persisted.categories) && persisted.categories.length > 0
        ? persisted.categories
        : createSystemCategories(),
    transactions: Array.isArray(persisted.transactions) ? persisted.transactions : [],
    transfers: Array.isArray(persisted.transfers) ? persisted.transfers : [],
    goals: Array.isArray(persisted.goals) ? persisted.goals : [],
    debts: Array.isArray(persisted.debts) ? persisted.debts : [],
  }
  const workspace = backup.version >= 4 || persisted.moneyUnit === 'minor'
    ? originalWorkspace
    : migrateWorkspaceToMinor(originalWorkspace)
  workspace.transactions = workspace.transactions.map(normalizeTransaction)

  await replaceWorkspace(workspace, Boolean(persisted.isDemoMode))

  return true
}

export async function replaceWorkspace(workspace: WorkspaceData, isDemoMode = false) {
  const state = { ...workspace, moneyUnit: 'minor', isDemoMode }
  await replaceStoredWorkspace('finly-local-storage-data', JSON.stringify({ state, version: 5 }))
  if (workspace.rateHistory) restoreRateHistory(workspace.rateHistory)
  useDataStore.setState(state as Partial<DataState>)
}

export function subscribeToRateHistory() {
  return useCurrencyStore.subscribe((state, previous) => {
    if (state.ratesHistory !== previous.ratesHistory && useDataStore.persist.hasHydrated()) {
      useDataStore.setState({ rateHistory: state.ratesHistory })
    }
  })
}
