import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type {
  Account,
  Category,
  CreateAccountInput,
  CreateCategoryInput,
  CreateGoalInput,
  CreateTransactionInput,
  CreateTransferInput,
  Debt,
  Goal,
  Profile,
  Transaction,
  Transfer,
  TransferTransitState,
  ExchangeRateRecord,
  LinkTransferOptions,
  FinancialObligation, ObligationEvent, ObligationInstallment, CreateObligationInput, ObligationPaymentInput,
} from '@/types'
import { useCurrencyStore } from '@/store'
import { MAX_AMOUNT, toMinor } from '@/lib/money'
import { applyObligationPayment, createObligationRecord, obligationPosition, projectObligationBook, validateSchedule, writeOffEvents } from '@/lib/obligations'
import { convertMinor, fxForTransaction, normalizeRate } from '@/lib/fx'
import { defaultNature, normalizeTransaction, validateTransactionChange } from '@/lib/transactionNature'
import { eraseStoredWorkspace, commitStoredWorkspace, replaceStoredWorkspace, setWorkspaceSnapshotReader, skipNextWorkspaceWrite, workspaceStorage } from '@/store/workspaceStorage'
import { buildTransfer, linkTransfer, unlinkTransferRecords, transitionTransfer } from '@/lib/transfers'
import { buildRefund, expenseNetBreakdown, isRefundableExpense, resolveRefunds, validateRefundAmount, type RefundInput, type RefundResolution } from '@/lib/refunds'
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
let realWorkspaceInDemo: WorkspaceData | null = null

function restoreRateHistory(rateHistory: ExchangeRateRecord[]) {
  const latest = (currency: ExchangeRateRecord['currency']) => rateHistory
    .filter((rate) => rate.currency === currency)
    .reduce<ExchangeRateRecord | undefined>((best, rate) => !best || rate.fetched_at > best.fetched_at ? rate : best, undefined)
  const usd = latest('USD')
  const eur = latest('EUR')
  const usdt = latest('USDT')
  const defaults = useCurrencyStore.getInitialState()
  useCurrencyStore.setState({
    exchangeRate: defaults.exchangeRate, eurRate: defaults.eurRate, usdtRate: defaults.usdtRate,
    effectiveDate: defaults.effectiveDate, source: defaults.source, isStale: true,
    ratesHistory: rateHistory,
    ...(usd ? {
      exchangeRate: usd.price, effectiveDate: usd.effective_date,
      source: usd.source === 'BANCO' ? 'MANUAL' : usd.source,
      isStale: Boolean(usd.is_stale || usd.source === 'SEED' || (usd.source === 'BCV' && usd.effective_date < new Date().toISOString().slice(0, 10))),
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
  obligations: FinancialObligation[]
  obligationEvents: ObligationEvent[]
  rateHistory?: ExchangeRateRecord[]
  isDemoMode: boolean

  // Account Actions
  addAccount: (input: CreateAccountInput, requestId?: string) => Promise<Account>
  updateAccount: (id: string, updates: Partial<Account>) => Promise<void>
  deleteAccount: (id: string) => Promise<void>

  // Category Actions
  addCategory: (input: CreateCategoryInput, requestId?: string) => Promise<Category>

  // Transaction Actions
  addTransaction: (input: CreateTransactionInput) => Transaction
  saveTransaction: (input: CreateTransactionInput, requestId: string) => Promise<Transaction>
  addPendingTransaction: (input: CreateTransactionInput, requestId: string) => Promise<Transaction>
  settleTransaction: (id: string, amount?: number, confirmExcess?: boolean) => Promise<void>
  releaseTransaction: (id: string) => Promise<void>
  transitionTransfer: (id: string, next: TransferTransitState) => Promise<void>
  deleteTransaction: (id: string) => void | Promise<void>
  updateTransaction: (id: string, updates: Partial<Transaction>, confirmExcess?: boolean) => Promise<void>
  addRefund: (input: RefundInput) => Promise<Transaction>
  editRefund: (id: string, input: RefundInput) => Promise<Transaction>
  resolveRefund: (id: string, resolution: RefundResolution, confirmed?: boolean) => Promise<void>
  deleteExpenseWithRefunds: (id: string, resolution: RefundResolution, confirmed?: boolean) => Promise<void>

  // Transfer Actions
  addTransfer: (input: CreateTransferInput) => Promise<Transfer>
  editTransfer: (id: string, input: CreateTransferInput) => Promise<void>
  linkAsTransfer: (options: LinkTransferOptions) => Promise<Transfer>
  unlinkTransfer: (id: string) => Promise<void>
  deleteTransfer: (id: string) => Promise<void>

  // Goal Actions
  addGoal: (input: CreateGoalInput, requestId?: string) => Promise<Goal>
  addGoalContribution: (goalId: string, amount: number, note?: string, requestId?: string) => Promise<void>
  deleteGoal: (id: string) => Promise<void>

  createObligation: (input: CreateObligationInput) => Promise<FinancialObligation>
  updateObligationSchedule: (id: string, installments: ObligationInstallment[], requestId: string) => Promise<void>
  payObligation: (input: ObligationPaymentInput) => Promise<void>
  reverseObligationPayment: (operationId: string) => Promise<void>
  writeOffObligation: (id: string, requestId: string, date: string, fx: ObligationEvent['fx']) => Promise<void>

  // Profile & Reset Actions
  updateProfile: (updates: Partial<Profile>) => Promise<void>
  saveManualRate: (rate: number) => Promise<void>
  setDemoMode: (enabled: boolean) => void
  resetToDemoData: () => void
  clearAllData: () => Promise<void>
}

function buildTransaction(input: CreateTransactionInput, state: DataState, requestId?: string): Transaction {
  if (input.nature === 'refund') throw new Error('Usa el registro de reembolsos vinculados')
  const categories = state.categories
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
    id: requestId ?? `tx-${crypto.randomUUID()}`,
    user_id: state.profile.id,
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
    eur_rate: input.eur_rate ?? currencyState.eurRate,
    exchange_rate_source: appliedSource,
    exchange_rate_date: appliedDate,
    equivalent_amount: equivalentAmount,
    created_at: nowIso,
    updated_at: nowIso,
  }

  validateTransactionChange(newTx, state.transactions)
  return newTx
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
  obligations: state.obligations,
  obligationEvents: state.obligationEvents,
  rateHistory: useCurrencyStore.getState().ratesHistory,
})

let financialChanges: Promise<unknown> = Promise.resolve()
function mergeChanges<T extends { id: string }>(before: T[], after: T[], current: T[]): T[] {
  const previous = new Map(before.map((item) => [item.id, item]))
  const latest = new Map(current.map((item) => [item.id, item]))
  const afterIds = new Set(after.map((item) => item.id))
  return [
    ...after.flatMap((item) => previous.get(item.id) === item
      ? (latest.has(item.id) ? [latest.get(item.id)!] : []) : [item]),
    ...current.filter((item) => !previous.has(item.id) && !afterIds.has(item.id)),
  ]
}

function serializeCurrentWorkspace() {
  const state = useDataStore.getState()
  const workspace = state.isDemoMode && realWorkspaceInDemo ? realWorkspaceInDemo : snapshotWorkspace(state)
  return JSON.stringify({ state: { ...workspace, moneyUnit: 'minor', isDemoMode: state.isDemoMode && !realWorkspaceInDemo }, version: 5 })
}

type FinancialPatch = Pick<DataState, 'transactions' | 'transfers'> & Partial<Pick<DataState, 'obligations' | 'obligationEvents' | 'goals' | 'accounts' | 'categories' | 'profile' | 'rateHistory'>>
function changeFinancialRecords<T>(change: (state: DataState) => {
  patch: FinancialPatch; result: T
}): Promise<T> {
  const operation = financialChanges.then(async () => {
    const state = useDataStore.getState()
    const { patch, result } = change(state)
    if (patch.transactions === state.transactions && patch.transfers === state.transfers &&
      (!patch.obligations || patch.obligations === state.obligations) &&
      (!patch.obligationEvents || patch.obligationEvents === state.obligationEvents) &&
      (!patch.goals || patch.goals === state.goals) &&
      (!patch.accounts || patch.accounts === state.accounts) &&
      (!patch.categories || patch.categories === state.categories) &&
      (!patch.profile || patch.profile === state.profile) &&
      (!patch.rateHistory || patch.rateHistory === state.rateHistory)) return result
    const apply = () => {
      const current = useDataStore.getState()
      skipNextWorkspaceWrite()
      useDataStore.setState({
        transfers: mergeChanges(state.transfers, patch.transfers, current.transfers),
        transactions: mergeChanges(state.transactions, patch.transactions, current.transactions),
        ...(patch.obligations ? { obligations: mergeChanges(state.obligations, patch.obligations, current.obligations) } : {}),
        ...(patch.obligationEvents ? { obligationEvents: mergeChanges(state.obligationEvents, patch.obligationEvents, current.obligationEvents) } : {}),
        ...(patch.goals ? { goals: mergeChanges(state.goals, patch.goals, current.goals) } : {}),
        ...(patch.accounts ? { accounts: mergeChanges(state.accounts, patch.accounts, current.accounts) } : {}),
        ...(patch.categories ? { categories: mergeChanges(state.categories, patch.categories, current.categories) } : {}),
        ...(patch.profile ? { profile: patch.profile } : {}),
        ...(patch.rateHistory ? { rateHistory: patch.rateHistory } : {}),
      })
      if (patch.rateHistory) {
        const manual = patch.rateHistory[0]
        if (manual?.source === 'MANUAL') useCurrencyStore.setState({
          exchangeRate: manual.price, effectiveDate: manual.effective_date, source: 'MANUAL',
          isStale: false, ratesHistory: patch.rateHistory,
        })
      }
    }
    if (!state.isDemoMode) {
      const workspace = { ...snapshotWorkspace(state), ...patch, moneyUnit: 'minor', isDemoMode: false }
      await commitStoredWorkspace('finly-local-storage-data', JSON.stringify({ state: workspace, version: 5 }), apply)
    } else apply()
    return result
  })
  financialChanges = operation.catch(() => {})
  return operation
}

function transferFx() {
  const rates = useCurrencyStore.getState()
  return { usd: rates.exchangeRate, usdt: rates.usdtRate, eur: rates.eurRate }
}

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
      obligations: parsed.obligations ?? [],
      obligationEvents: parsed.obligationEvents ?? [],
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
      obligations: [],
      obligationEvents: [],
      isDemoMode: false,

      addAccount: (input, requestId = crypto.randomUUID()) => changeFinancialRecords((state) => {
        const id = `acc-${requestId}`
        const existing = state.accounts.find((account) => account.id === id)
        if (existing) return { patch: { transactions: state.transactions, transfers: state.transfers }, result: existing }
        if (!input.name.trim() || !Number.isFinite(input.initial_balance) || Math.abs(input.initial_balance) > MAX_AMOUNT) {
          throw new Error('Escribe un nombre y un saldo válido para la cuenta.')
        }
        const nowIso = new Date().toISOString()
        const isFirst = state.accounts.length === 0
        const newAccount: Account = {
          id,
          user_id: state.profile.id,
          name: input.name.trim(),
          provider: input.provider.trim(),
          type: input.type,
          currency: input.currency,
          initial_balance: toMinor(input.initial_balance),
          initial_balance_known: input.initial_balance_known ?? true,
          color: input.color || '#5D39AE',
          icon: input.icon || 'Wallet',
          account_number: input.account_number?.trim() || null,
          is_primary: isFirst,
          created_at: nowIso,
          updated_at: nowIso,
        }

        return { patch: { transactions: state.transactions, transfers: state.transfers,
          accounts: [...state.accounts, newAccount] }, result: newAccount }
      }),

      updateAccount: (id, updates) => changeFinancialRecords((state) => ({
        patch: { transactions: state.transactions, transfers: state.transfers,
          accounts: state.accounts.map((acc) =>
            acc.id === id ? { ...acc, ...updates, updated_at: new Date().toISOString() } : acc
          ) }, result: undefined,
      })),

      deleteAccount: (id) => changeFinancialRecords((state) => {
        if (state.transactions.some((t) => t.account_id === id)) {
          throw new Error('Esta cuenta tiene movimientos vinculados y debe conservarse para mantener el historial.')
        }
        return { patch: { transactions: state.transactions, transfers: state.transfers,
          accounts: state.accounts.filter((acc) => acc.id !== id) }, result: undefined }
      }),

      addCategory: (input, requestId = crypto.randomUUID()) => changeFinancialRecords((state) => {
        const id = `cat-${requestId}`
        const existing = state.categories.find((category) => category.id === id)
        if (existing) return { patch: { transactions: state.transactions, transfers: state.transfers }, result: existing }
        if (!input.name.trim()) throw new Error('Escribe un nombre para la categoría.')
        const nowIso = new Date().toISOString()
        const group = input.group || input.type || 'expense'
        const newCategory: Category = {
          id,
          user_id: state.profile.id,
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

        return { patch: { transactions: state.transactions, transfers: state.transfers,
          categories: [...state.categories, newCategory] }, result: newCategory }
      }),

      addTransaction: (input) => {
        if (input.settlement_status === 'pending') throw new Error('Usa el registro atómico de pendientes')
        const transaction = buildTransaction(input, get())
        set((state) => ({ transactions: [transaction, ...state.transactions] }))
        return transaction
      },

      saveTransaction: (input, requestId) => changeFinancialRecords((state) => {
        if (!state.accounts.some((account) => account.id === input.account_id)) throw new Error('Selecciona una cuenta válida')
        if (input.settlement_status === 'pending') throw new Error('Usa el registro atómico de pendientes')
        const existing = state.transactions.find((transaction) => transaction.id === requestId)
        if (existing) {
          if (existing.type !== input.type || existing.amount !== input.amount || existing.account_id !== input.account_id ||
            existing.currency !== input.currency || existing.category_id !== input.category_id || existing.date !== input.date) {
            throw new Error('Identificador de operación duplicado')
          }
          return { patch: { transfers: state.transfers, transactions: state.transactions }, result: existing }
        }
        const transaction = buildTransaction(input, state, requestId)
        return { patch: { transfers: state.transfers, transactions: [transaction, ...state.transactions] }, result: transaction }
      }),

      addPendingTransaction: (input, requestId) => changeFinancialRecords((state) => {
        if (!state.accounts.some((a) => a.id === input.account_id)) throw new Error('Selecciona una cuenta válida')
        if (input.nature === 'internal_transfer' || input.nature === 'refund') throw new Error('Usa la operación vinculada correspondiente')
        const existing = state.transactions.find((t) => t.id === requestId)
        if (existing && (existing.type !== input.type || existing.amount !== input.amount || existing.account_id !== input.account_id)) {
          throw new Error('Identificador de operación duplicado')
        }
        if (existing) return { patch: { transfers: state.transfers, transactions: state.transactions }, result: existing }
        const transaction = buildTransaction({ ...input, settlement_status: 'pending' }, state, requestId)
        return { patch: { transfers: state.transfers, transactions: [transaction, ...state.transactions] }, result: transaction }
      }),

      settleTransaction: (id, amount, confirmExcess = false) => changeFinancialRecords((state) => {
        const current = state.transactions.find((t) => t.id === id)
        if (!current || current.transfer_id) throw new Error('El movimiento no existe o pertenece a una transferencia')
        if (current.settlement_status === 'settled' && (amount === undefined || amount === current.amount)) {
          return { patch: { transfers: state.transfers, transactions: state.transactions }, result: undefined }
        }
        if (current.settlement_status !== 'pending') throw new Error('Solo se pueden liquidar movimientos pendientes')
        const finalAmount = amount ?? current.amount
        const updated: Transaction = { ...current, amount: finalAmount, settlement_status: 'settled', updated_at: new Date().toISOString(),
          equivalent_amount: convertMinor(finalAmount, current.currency, current.currency === 'USD' ? 'VES' : 'USD', fxForTransaction(current, transferFx())) }
        validateTransactionChange(updated, state.transactions, current)
        if (updated.nature === 'refund') validateRefundAmount(updated, state.transactions, transferFx(), confirmExcess)
        return { patch: { transfers: state.transfers, transactions: state.transactions.map((t) => t.id === id ? updated : t) }, result: undefined }
      }),

      releaseTransaction: (id) => changeFinancialRecords((state) => {
        const current = state.transactions.find((t) => t.id === id)
        if (!current || current.transfer_id) throw new Error('El movimiento no existe o pertenece a una transferencia')
        if (current.settlement_status === 'cancelled') return { patch: { transfers: state.transfers, transactions: state.transactions }, result: undefined }
        if (current.settlement_status !== 'pending') throw new Error('Solo se pueden liberar movimientos pendientes')
        const updated: Transaction = { ...current, settlement_status: 'cancelled', updated_at: new Date().toISOString() }
        validateTransactionChange(updated, state.transactions, current)
        return { patch: { transfers: state.transfers, transactions: state.transactions.map((t) => t.id === id ? updated : t) }, result: undefined }
      }),

      transitionTransfer: (id, next) => changeFinancialRecords((state) => {
        const current = state.transfers.find((t) => t.id === id)
        if (!current) throw new Error('La transferencia no existe')
        const legs = state.transactions.filter((t) => t.transfer_id === id)
        const changed = transitionTransfer(current, legs, next)
        if (changed.transfer === current) return { patch: { transfers: state.transfers, transactions: state.transactions }, result: undefined }
        const byId = new Map(changed.legs.map((t) => [t.id, t]))
        return { patch: { transfers: state.transfers.map((t) => t.id === id ? changed.transfer : t),
          transactions: state.transactions.map((t) => byId.get(t.id) ?? t) }, result: undefined }
      }),

      deleteTransaction: (id) => {
        const target = get().transactions.find((t) => t.id === id)
        if (target?.transfer_id) return get().deleteTransfer(target.transfer_id)
        if (target?.obligation_id) throw new Error('Revierte el abono desde la obligación vinculada')
        return changeFinancialRecords((state) => {
          if (state.transactions.some((t) => t.nature === 'refund' && t.linked_transaction_id === id)) {
            throw new Error('Elige qué hacer con los reembolsos antes de eliminar el gasto')
          }
          return { patch: { transfers: state.transfers, transactions: state.transactions.filter((t) => t.id !== id) }, result: undefined }
        })
      },

      updateTransaction: (id, updates, confirmExcess = false) => changeFinancialRecords((state) => {
        const current = state.transactions.find((t) => t.id === id)
        if (!current || current.transfer_id || current.obligation_id || current.nature === 'refund' || updates.nature === 'refund' || updates.obligation_id) {
          throw new Error('Usa la operación vinculada para modificar este movimiento')
        }
        const updated = { ...current, ...updates, id, updated_at: new Date().toISOString() }
        if (updates.category_id) updated.category = state.categories.find((c) => c.id === updates.category_id)
        validateTransactionChange(updated, state.transactions, current)
        const refunds = state.transactions.filter((t) => t.nature === 'refund' && t.linked_transaction_id === id)
        if (refunds.length && expenseNetBreakdown(updated, state.transactions, transferFx()).netMinor < 0 && !confirmExcess) {
          throw new Error('El monto es menor que los reembolsos recibidos. Confirma el exceso para continuar.')
        }
        const transactions = state.transactions.map((t) => t.id === id ? updated :
          t.nature === 'refund' && t.linked_transaction_id === id
            ? { ...t, category_id: updated.category_id, category: updated.category, updated_at: updated.updated_at } : t)
        return { patch: { transfers: state.transfers, transactions }, result: undefined }
      }),

      addRefund: (input) => changeFinancialRecords((state) => {
        const existing = input.request_id && state.transactions.find((t) => t.id === input.request_id)
        if (existing) {
          if (existing.nature !== 'refund') throw new Error('Identificador de operación duplicado')
          return { patch: { transfers: state.transfers, transactions: state.transactions }, result: existing }
        }
        const refund = buildRefund(input, state.transactions, state.accounts, state.profile.id, transferFx())
        return { patch: { transfers: state.transfers, transactions: [refund, ...state.transactions] }, result: refund }
      }),

      editRefund: (id, input) => changeFinancialRecords((state) => {
        const previous = state.transactions.find((t) => t.id === id && t.nature === 'refund')
        if (!previous) throw new Error('El reembolso no existe')
        const built = buildRefund({ ...input, request_id: id }, state.transactions, state.accounts, state.profile.id, transferFx())
        const refund = { ...built, created_at: previous.created_at }
        validateTransactionChange(refund, state.transactions, previous)
        validateRefundAmount(refund, state.transactions, transferFx(), input.confirm_excess)
        return { patch: { transfers: state.transfers, transactions: state.transactions.map((t) => t.id === id ? refund : t) }, result: refund }
      }),

      resolveRefund: (id, resolution, confirmed = false) => changeFinancialRecords((state) => ({
        patch: { transfers: state.transfers, transactions: resolveRefunds(state.transactions, [id], resolution, transferFx(), confirmed, state.categories) },
        result: undefined,
      })),

      deleteExpenseWithRefunds: (id, resolution, confirmed = false) => changeFinancialRecords((state) => {
        const parent = state.transactions.find((t) => t.id === id)
        if (!parent || !isRefundableExpense(parent)) throw new Error('El gasto original no existe')
        const ids = state.transactions.filter((t) => t.nature === 'refund' && t.linked_transaction_id === id).map((t) => t.id)
        const transactions = resolveRefunds(state.transactions, ids, resolution, transferFx(), confirmed, state.categories).filter((t) => t.id !== id)
        return { patch: { transfers: state.transfers, transactions }, result: undefined }
      }),

      addTransfer: (input) => changeFinancialRecords((state) => {
        const existing = input.request_id && state.transfers.find((t) => t.id === input.request_id)
        if (existing) return { patch: { transfers: state.transfers, transactions: state.transactions }, result: existing }
        const { transfer, legs } = buildTransfer(input, state.accounts, state.profile.id, transferFx())
        return { patch: { transfers: [transfer, ...state.transfers], transactions: [...legs, ...state.transactions] }, result: transfer }
      }),

      linkAsTransfer: (options) => changeFinancialRecords((state) => {
        const { transfer, legs } = linkTransfer(options, state.transactions, state.accounts, transferFx())
        const byId = new Map(legs.map((leg) => [leg.id, leg]))
        return { patch: { transfers: [transfer, ...state.transfers],
          transactions: state.transactions.map((t) => byId.get(t.id) ?? t) }, result: transfer }
      }),

      editTransfer: (id, input) => changeFinancialRecords((state) => {
        const current = state.transfers.find((t) => t.id === id)
        const oldLegs = state.transactions.filter((t) => t.transfer_id === id)
        const out = oldLegs.find((t) => t.transfer_direction === 'out')
        const incoming = oldLegs.find((t) => t.transfer_direction === 'in')
        if (!current || !out || !incoming || oldLegs.length !== 2) throw new Error('La transferencia está incompleta')
        if ((current.transit_state ?? 'completed') !== 'completed' || input.transit_state) throw new Error('Completa o revierte el tránsito antes de editar')
        const built = buildTransfer(input, state.accounts, state.profile.id, transferFx())
        const updated: Transfer = { ...built.transfer, id, created_at: current.created_at,
          original_transactions: current.original_transactions }
        const replacements = new Map([
          [out.id, { ...out, ...built.legs[0], id: out.id, transfer_id: id, created_at: out.created_at }],
          [incoming.id, { ...incoming, ...built.legs[1], id: incoming.id, transfer_id: id,
            transfer_fee_minor: undefined, created_at: incoming.created_at }],
        ])
        return { patch: { transfers: state.transfers.map((t) => t.id === id ? updated : t),
          transactions: state.transactions.map((t) => replacements.get(t.id) ?? t) }, result: undefined }
      }),

      unlinkTransfer: (id) => changeFinancialRecords((state) => {
        const transfer = state.transfers.find((t) => t.id === id)
        if (!transfer) throw new Error('La transferencia no existe')
        if ((transfer.transit_state ?? 'completed') !== 'completed') throw new Error('Solo se pueden desvincular transferencias completadas')
        const restored = unlinkTransferRecords(transfer, state.transactions.filter((t) => t.transfer_id === id))
        const byId = new Map(restored.map((t) => [t.id, t]))
        return { patch: { transfers: state.transfers.filter((t) => t.id !== id),
          transactions: state.transactions.map((t) => byId.get(t.id) ?? t) }, result: undefined }
      }),

      deleteTransfer: (id) => changeFinancialRecords((state) => {
        const transfer = state.transfers.find((t) => t.id === id)
        if (!transfer) throw new Error('La transferencia no existe')
        if ((transfer.transit_state ?? 'completed') !== 'completed') throw new Error('Conserva el historial de tránsito de esta transferencia')
        return { patch: { transfers: state.transfers.filter((t) => t.id !== id),
          transactions: state.transactions.filter((t) => t.transfer_id !== id) }, result: undefined }
      }),

      addGoal: (input, requestId = crypto.randomUUID()) => changeFinancialRecords((state) => {
        const id = `goal-${requestId}`
        const existing = state.goals.find((goal) => goal.id === id)
        if (existing) return { patch: { transactions: state.transactions, transfers: state.transfers }, result: existing }
        if (!input.name.trim() || !Number.isFinite(input.target_amount) || input.target_amount <= 0 || input.target_amount > MAX_AMOUNT) {
          throw new Error('Escribe un nombre y un monto válido para la meta.')
        }
        const nowIso = new Date().toISOString()
        const newGoal: Goal = {
          id,
          user_id: state.profile.id,
          name: input.name.trim(),
          emoji: input.emoji || '🎯',
          target_amount: toMinor(input.target_amount),
          currency: input.currency,
          deadline: input.deadline || null,
          created_at: nowIso,
          updated_at: nowIso,
          contributions: [],
        }

        return { patch: { transactions: state.transactions, transfers: state.transfers, goals: [...state.goals, newGoal] }, result: newGoal }
      }),

      addGoalContribution: (goalId, amount, note, requestId = crypto.randomUUID()) => changeFinancialRecords((state) => {
        const nowIso = new Date().toISOString()
        const nowFormatted = new Date().toISOString().split('T')[0]
        const targetGoal = state.goals.find((g) => g.id === goalId)
        if (!targetGoal) throw new Error('No se encontró la meta.')
        const id = `gc-${requestId}`
        if (targetGoal.contributions?.some((item) => item.id === id)) {
          return { patch: { transactions: state.transactions, transfers: state.transfers }, result: undefined }
        }
        if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) throw new Error('Escribe un monto válido para el aporte.')

        const contribution = {
          id,
          goal_id: goalId,
          user_id: state.profile.id,
          amount: toMinor(amount),
          currency: targetGoal.currency,
          note: note || 'Aporte a meta',
          date: nowFormatted,
          created_at: nowIso,
        }

        return { patch: { transactions: state.transactions, transfers: state.transfers,
          goals: state.goals.map((g) =>
            g.id === goalId
              ? {
                  ...g,
                  contributions: [...(g.contributions || []), contribution],
                  updated_at: nowIso,
                }
              : g
          ) }, result: undefined }
      }),

      deleteGoal: (id) => changeFinancialRecords((state) => ({
        patch: { transactions: state.transactions, transfers: state.transfers, goals: state.goals.filter((g) => g.id !== id) },
        result: undefined,
      })),

      createObligation: (input) => changeFinancialRecords((state) => {
        const book = projectObligationBook(state.obligations, state.obligationEvents, state.debts)
        const existing = book.obligations.find((o) => o.id === `ob-${input.requestId}`)
        if (existing) return { patch: { transactions: state.transactions, transfers: state.transfers }, result: existing }
        const obligation = createObligationRecord(input, state.profile.id)
        return { patch: { transactions: state.transactions, transfers: state.transfers,
          obligations: [...book.obligations, obligation], obligationEvents: book.events }, result: obligation }
      }),
      updateObligationSchedule: (id, installments, requestId) => changeFinancialRecords((state) => {
        const book = projectObligationBook(state.obligations, state.obligationEvents, state.debts)
        const obligation = book.obligations.find((o) => o.id === id)
        if (!obligation || !requestId) throw new Error('Obligación no válida')
        if (obligation.scheduleRequestIds?.includes(requestId)) return { patch: { transactions: state.transactions, transfers: state.transfers }, result: undefined }
        validateSchedule(obligation.expectedTotalMinor, installments)
        const position = obligationPosition(obligation, book.events)
        const otherIds = new Set(book.obligations.filter((o) => o.id !== id).flatMap((o) => o.installments.map((i) => i.id)))
        if (new Set(installments.map((i) => i.id)).size !== installments.length ||
          installments.some((i) => otherIds.has(i.id)) ||
          installments.some((i) => !i.id || (position.installments.find((old) => old.id === i.id)?.paidMinor ?? 0) > i.amountMinor) ||
          position.installments.some((i) => i.paidMinor > 0 && !installments.some((next) => next.id === i.id))) {
          throw new Error('No puedes eliminar o reducir una cuota por debajo de sus abonos')
        }
        const updated = { ...obligation, installments, scheduleRequestIds: [...(obligation.scheduleRequestIds ?? []), requestId], updatedAt: new Date().toISOString() }
        return { patch: { transactions: state.transactions, transfers: state.transfers,
          obligations: book.obligations.map((o) => o.id === id ? updated : o), obligationEvents: book.events }, result: undefined }
      }),
      payObligation: (input) => changeFinancialRecords((state) => {
        const book = projectObligationBook(state.obligations, state.obligationEvents, state.debts)
        if (book.obligations.some((o) => o.reversedOperationIds?.includes(input.requestId))) throw new Error('Este abono ya fue revertido')
        const previous = book.events.filter((e) => e.operationId === input.requestId)
        if (previous.length) {
          const movements = previous.map((e) => state.transactions.find((t) => t.id === e.transactionId))
          if (previous.some((e) => e.obligationId !== input.obligationId || e.installmentId !== input.installmentId ||
            e.date !== input.date || e.fx.usd !== input.fx.usd || e.fx.usdt !== input.fx.usdt || e.fx.eur !== input.fx.eur) ||
            movements.some((t) => !t || t.account_id !== input.accountId) ||
            movements.reduce((sum, t) => sum + (t?.amount ?? 0), 0) !== input.amountMinor) {
            throw new Error('El identificador ya pertenece a otro abono')
          }
          return { patch: { transactions: state.transactions, transfers: state.transfers }, result: undefined }
        }
        const obligation = book.obligations.find((o) => o.id === input.obligationId)
        const account = state.accounts.find((a) => a.id === input.accountId)
        if (!obligation || !account) throw new Error('Selecciona una obligación y una cuenta válidas')
        const payment = applyObligationPayment(obligation, book.events, input, account, state.categories, state.profile.id)
        return { patch: { transfers: state.transfers, transactions: [...payment.transactions, ...state.transactions],
          obligations: book.obligations, obligationEvents: [...book.events, ...payment.events] }, result: undefined }
      }),
      reverseObligationPayment: (operationId) => changeFinancialRecords((state) => {
        const book = projectObligationBook(state.obligations, state.obligationEvents, state.debts)
        const matching = book.events.filter((e) => e.operationId === operationId)
        if (!matching.length) return { patch: { transactions: state.transactions, transfers: state.transfers }, result: undefined }
        const obligationId = matching[0].obligationId
        const obligation = book.obligations.find((o) => o.id === obligationId)!
        const related = book.events.filter((e) => e.obligationId === obligationId)
        const operations = [...new Set(related.map((e) => e.operationId))]
        const index = operations.indexOf(operationId)
        const later = new Set(operations.slice(index + 1))
        let events = book.events.filter((e) => e.obligationId !== obligationId ||
          (e.operationId !== operationId && !later.has(e.operationId)))
        const removedTx = new Set(related.filter((e) => e.operationId === operationId || later.has(e.operationId))
          .map((e) => e.transactionId).filter(Boolean))
        let transactions = state.transactions.filter((t) => !removedTx.has(t.id))
        // Reallocate later collections using their original account amounts and frozen rates.
        for (const next of operations.slice(index + 1)) {
          const group = related.filter((e) => e.operationId === next)
          const first = group[0]
          if (first.legacy || first.type === 'write_off') {
            events = [...events, ...group]
            continue
          }
          const original = group.map((e) => state.transactions.find((t) => t.id === e.transactionId))
          if (original.some((t) => !t || t.obligation_id !== obligationId || !t.account_id)) throw new Error('Faltan movimientos del abono')
          const account = state.accounts.find((a) => a.id === original[0]!.account_id)
          if (!account || original.some((t) => t!.account_id !== account.id)) throw new Error('La cuenta del abono no es válida')
          const payment = applyObligationPayment(obligation, events, {
            requestId: next, obligationId, installmentId: first.installmentId,
            amountMinor: original.reduce((sum, t) => sum + t!.amount, 0), accountId: account.id,
            date: first.date, fx: first.fx,
          }, account, state.categories, state.profile.id)
          events = [...events, ...payment.events]
          transactions = [...payment.transactions, ...transactions]
        }
        return { patch: { transfers: state.transfers, transactions,
          obligations: book.obligations.map((o) => o.id === obligationId
            ? { ...o, reversedOperationIds: [...(o.reversedOperationIds ?? []), operationId], updatedAt: new Date().toISOString() } : o),
          obligationEvents: events }, result: undefined }
      }),
      writeOffObligation: (id, requestId, date, fx) => changeFinancialRecords((state) => {
        const book = projectObligationBook(state.obligations, state.obligationEvents, state.debts)
        if (book.obligations.some((o) => o.reversedOperationIds?.includes(requestId))) throw new Error('Esta operación ya fue revertida')
        const previous = book.events.filter((e) => e.operationId === requestId)
        if (previous.length) {
          if (previous.some((e) => e.obligationId !== id || e.type !== 'write_off')) throw new Error('El identificador ya pertenece a otra operación')
          return { patch: { transactions: state.transactions, transfers: state.transfers }, result: undefined }
        }
        const obligation = book.obligations.find((o) => o.id === id)
        if (!obligation) throw new Error('Obligación no válida')
        const events = writeOffEvents(obligation, book.events, requestId, date, fx)
        if (!events.length) return { patch: { transactions: state.transactions, transfers: state.transfers }, result: undefined }
        return { patch: { transactions: state.transactions, transfers: state.transfers,
          obligations: book.obligations, obligationEvents: [...book.events, ...events] }, result: undefined }
      }),

      updateProfile: (updates) => changeFinancialRecords((state) => ({
        patch: { transactions: state.transactions, transfers: state.transfers,
          profile: { ...state.profile, ...updates, updated_at: new Date().toISOString() } }, result: undefined,
      })),

      saveManualRate: (rate) => changeFinancialRecords((state) => {
        if (!Number.isFinite(rate) || rate <= 0 || rate > MAX_AMOUNT) throw new Error('Escribe una tasa válida mayor que cero.')
        const now = new Date().toISOString()
        const record: ExchangeRateRecord = {
          id: `rate-manual-${crypto.randomUUID()}`, source: 'MANUAL', currency: 'USD', price: rate,
          effective_date: now.slice(0, 10), fetched_at: now, is_stale: false,
        }
        return { patch: { transactions: state.transactions, transfers: state.transfers,
          rateHistory: [record, ...useCurrencyStore.getState().ratesHistory] }, result: undefined }
      }),

      setDemoMode: (enabled) => {
        const state = get()
        if (enabled === state.isDemoMode) return

        if (enabled) {
          realWorkspaceInDemo = snapshotWorkspace(state)
          clearWorkspaceStorageKeys()
          set({ ...demoWorkspace(), obligations: [], obligationEvents: [], isDemoMode: true })
          return
        }

        const backup = realWorkspaceInDemo ?? readWorkspaceBackup()
        realWorkspaceInDemo = null
        clearWorkspaceStorageKeys()
        set({ ...(backup ?? createEmptyWorkspace()), obligations: backup?.obligations ?? [], obligationEvents: backup?.obligationEvents ?? [], isDemoMode: false })
      },

      resetToDemoData: () => {
        if (get().isDemoMode) {
          set({ ...demoWorkspace(), obligations: [], obligationEvents: [], isDemoMode: true })
          return
        }
        get().setDemoMode(true)
      },

      clearAllData: () => {
        const operation = financialChanges.then(async () => {
          const empty = { ...createEmptyWorkspace(), obligations: [], obligationEvents: [],
            rateHistory: [], moneyUnit: 'minor' as const, isDemoMode: false }
          await eraseStoredWorkspace('finly-local-storage-data', JSON.stringify({ state: empty, version: 5 }))
          realWorkspaceInDemo = null
          skipNextWorkspaceWrite()
          set(empty)
          useCurrencyStore.setState({ ...useCurrencyStore.getInitialState(), ratesHistory: empty.rateHistory })
          try {
            for (const key of Object.keys(localStorage)) {
              if ([REAL_DATA_BACKUP_KEY, LAST_ACCOUNT_KEY, 'finly-local-storage-data', 'finly-android-movement-draft-v1',
                'finly-currency'].includes(key) || key.startsWith('finly-migration-backup-') ||
                key.startsWith('finly-storage-recovery-') || key.startsWith('finly-local-storage-data-')) {
                localStorage.removeItem(key)
              }
            }
            localStorage.setItem('finly-book-erased', crypto.randomUUID())
          } catch {
            throw new Error('El libro se vació, pero faltó limpiar copias locales. Vuelve a intentar el borrado.')
          }
        })
        financialChanges = operation.catch(() => {})
        return operation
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
        rateHistory: state.rateHistory ?? useCurrencyStore.getState().ratesHistory,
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
        persistedState.obligations ??= []
        persistedState.obligationEvents ??= []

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
  const state = { ...workspace, obligations: workspace.obligations ?? [], obligationEvents: workspace.obligationEvents ?? [], moneyUnit: 'minor', isDemoMode }
  await replaceStoredWorkspace('finly-local-storage-data', JSON.stringify({ state, version: 5 }))
  skipNextWorkspaceWrite()
  useDataStore.setState(state as Partial<DataState>)
  if (workspace.rateHistory) restoreRateHistory(workspace.rateHistory)
}

export function subscribeToRateHistory() {
  setWorkspaceSnapshotReader(serializeCurrentWorkspace)
  return useCurrencyStore.subscribe((state, previous) => {
    if (state.ratesHistory !== previous.ratesHistory && useDataStore.persist.hasHydrated() &&
      useDataStore.getState().rateHistory !== state.ratesHistory) {
      useDataStore.setState({ rateHistory: state.ratesHistory })
    }
  })
}
