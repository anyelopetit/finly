import { z } from 'zod'
import type { WorkspaceData } from '@/lib/emptyData'
import { normalizeTransaction } from '@/lib/transactionNature'
import { validateObligationBook } from '@/lib/obligations'
import { transferSettlementStatuses } from '@/lib/transfers'

const calendarDay = z.string().date()
const id = z.string().min(1)
const minor = z.number().int().safe()
const entry = z.object({ id }).passthrough()
const currency = z.enum(['USD', 'VES', 'USDT', 'EUR'])
const nature = z.enum(['consumption', 'earnings', 'internal_transfer', 'refund', 'receivable_principal', 'payable_principal', 'interest_cost', 'write_off'])
const status = z.enum(['pending', 'settled', 'cancelled'])
const timestamps = { created_at: z.string().min(1), updated_at: z.string().min(1) }
const named = { name: z.string().min(1), user_id: id }
const transactionSchema = entry.extend({ type: z.enum(['income', 'expense']), amount: minor.nonnegative(), currency,
  user_id: id, category_id: id, description: z.string().nullable(), date: calendarDay, ...timestamps,
  nature: nature.optional(), settlement_status: status.optional(),
  account_id: id.nullish(), transfer_id: id.nullish(), linked_transaction_id: id.nullish(),
  transfer_fee_minor: minor.nonnegative().optional(),
  exchange_rate: z.number().positive().optional(), market_rate: z.number().positive().optional(), eur_rate: z.number().positive().optional(),
})
const backupSchema = z.object({
  schemaVersion: z.literal(5).optional(),
  exportedAt: z.string().datetime().optional(),
  moneyUnit: z.literal('minor'),
  profile: entry.extend({ display_name: z.string(), email: z.string(), primary_currency: currency,
    financial_profile_currency: currency.optional(),
    initial_balance_usd: minor, initial_balance_ves: minor, tracking_start_date: calendarDay, ...timestamps }),
  accounts: z.array(entry.extend({ ...named, ...timestamps, provider: z.string(), icon: z.string(), color: z.string(),
    type: z.enum(['cash', 'bank_ve', 'bank_us', 'p2p_crypto', 'digital_wallet', 'other']), initial_balance: minor, initial_balance_known: z.boolean().optional(), currency })),
  categories: z.array(entry.extend({ name: z.string().min(1), group: z.enum(['income', 'expense']),
    user_id: id.nullable(), icon: z.string(), color: z.string(), created_at: z.string() })),
  transactions: z.array(transactionSchema),
  transfers: z.array(entry.extend({ from_account_id: id, to_account_id: id, date: calendarDay, amount_out: minor.positive(),
    amount_in: minor.positive(), fee_amount: minor.nonnegative(), currency_out: currency, currency_in: currency,
    transit_state: z.enum(['initiated', 'debited_in_transit', 'completed', 'failed_reverted']).optional(),
    fx_spread_minor: minor.optional(), original_transactions: z.tuple([transactionSchema, transactionSchema]).optional(),
    eur_rate: z.number().positive().optional(),
  })),
  goals: z.array(entry.extend({ ...named, ...timestamps, emoji: z.string(), target_amount: minor.nonnegative(), currency, deadline: calendarDay.nullable(),
    contributions: z.array(entry.extend({ goal_id: id, user_id: id, amount: minor.nonnegative(), currency, date: calendarDay, created_at: z.string(), note: z.string().nullable() })).optional(),
  })),
  debts: z.array(entry.extend({ ...named, ...timestamps, initial_amount: minor.nonnegative(), currency, creditor: z.string().nullable(), due_date: calendarDay.nullable(),
    payments: z.array(entry.extend({ debt_id: id, user_id: id, amount: minor.nonnegative(), currency, date: calendarDay, created_at: z.string(), note: z.string().nullable() })).optional(),
  })),
  obligations: z.array(z.object({
    id, userId: id, kind: z.enum(['payable', 'receivable', 'bnpl']), counterparty: z.string().min(1), currency,
    principalMinor: minor.positive(), expectedTotalMinor: minor.positive(),
    installments: z.array(z.object({ id, amountMinor: minor.positive(), dueDate: calendarDay.nullable() }).strict()),
    createdAt: z.string().min(1), updatedAt: z.string().min(1), legacyDebtId: id.optional(),
    scheduleRequestIds: z.array(id).optional(), reversedOperationIds: z.array(id).optional(),
  }).strict()).optional(),
  obligationEvents: z.array(z.object({
    id, obligationId: id, installmentId: id, operationId: id,
    type: z.enum(['disbursement', 'collection', 'payment', 'interest', 'write_off', 'adjustment']),
    amountMinor: minor.positive(), currency, transactionId: id.nullable(), date: calendarDay,
    fx: z.object({ usd: z.number().finite().positive(), usdt: z.number().finite().positive(), eur: z.number().finite().positive() }).strict(),
    legacy: z.boolean().optional(),
  }).strict()).optional(),
  rateHistory: z.array(entry.extend({
    source: z.enum(['SEED', 'BCV', 'BINANCE_P2P', 'BANCO', 'MANUAL']),
    currency: z.enum(['USD', 'EUR', 'USDT', 'CNY']),
    price: z.number().finite().positive(), effective_date: calendarDay, fetched_at: z.string().datetime({ offset: true }),
  })).optional(),
})

/** Produce the same complete, versioned book that the importer validates. */
export function createWorkspaceBackup(workspace: WorkspaceData) {
  return { ...workspace, obligations: workspace.obligations ?? [], obligationEvents: workspace.obligationEvents ?? [],
    moneyUnit: 'minor' as const, schemaVersion: 5 as const, exportedAt: new Date().toISOString() }
}

export function parseWorkspaceBackup(raw: string): WorkspaceData & { exportedAt?: string } {
  const parsed = backupSchema.parse(JSON.parse(raw.replace(/^\uFEFF/, '')))
  for (const collection of [parsed.accounts, parsed.categories, parsed.transactions, parsed.transfers, parsed.goals, parsed.debts]) {
    if (new Set(collection.map((item) => item.id)).size !== collection.length) throw new Error('Hay identificadores duplicados')
  }
  const legsById = new Map<string, typeof parsed.transactions>()
  const transferIds = new Set(parsed.transfers.map((t) => t.id))
  for (const transaction of parsed.transactions) {
    if (transaction.transfer_id) {
      if (!transferIds.has(transaction.transfer_id)) throw new Error('Hay transferencias incompletas')
      const legs = legsById.get(transaction.transfer_id) ?? []
      legs.push(transaction)
      legsById.set(transaction.transfer_id, legs)
    } else if (transaction.nature === 'internal_transfer' || transaction.transfer_fee_minor) {
      throw new Error('Hay movimientos de transferencia sin vínculo')
    }
    if (transaction.account_id && !parsed.accounts.some((account) => account.id === transaction.account_id)) throw new Error('Hay movimientos sin cuenta válida')
    if (transaction.nature === 'refund' && (transaction.type !== 'income' || !parsed.transactions.some((parent) =>
      parent.id === transaction.linked_transaction_id && parent.id !== transaction.id && parent.type === 'expense' &&
      (!parent.nature || parent.nature === 'consumption') && (!parent.settlement_status || parent.settlement_status === 'settled') && !parent.transfer_id))) throw new Error('Hay reembolsos sin gasto original')
  }
  for (const transfer of parsed.transfers) {
    if (transfer.from_account_id === transfer.to_account_id ||
      !parsed.accounts.some((a) => a.id === transfer.from_account_id) ||
      !parsed.accounts.some((a) => a.id === transfer.to_account_id)) throw new Error('Hay transferencias con cuentas inválidas')
    const legs = legsById.get(transfer.id) ?? []
    if (legs.length !== 2 || !legs.some((t) => t.account_id === transfer.from_account_id && t.transfer_direction === 'out') ||
      !legs.some((t) => t.account_id === transfer.to_account_id && t.transfer_direction === 'in')) throw new Error('Hay transferencias incompletas')
    const out = legs.find((t) => t.transfer_direction === 'out')!
    const incoming = legs.find((t) => t.transfer_direction === 'in')!
    const [outStatus, inStatus] = transferSettlementStatuses(transfer.transit_state ?? 'completed')
    if ((out.settlement_status ?? 'settled') !== outStatus || (incoming.settlement_status ?? 'settled') !== inStatus ||
      out.type !== 'expense' || incoming.type !== 'income' ||
      (out.nature && out.nature !== 'internal_transfer') || (incoming.nature && incoming.nature !== 'internal_transfer')) {
      throw new Error('El estado de la transferencia y sus movimientos no coincide')
    }
    if ((out.transfer_fee_minor ?? 0) !== transfer.fee_amount) {
      throw new Error('La comisión del movimiento no coincide con la transferencia')
    }
    if (out.amount !== transfer.amount_out + (transfer.fx_spread_minor ?? 0) + transfer.fee_amount ||
      incoming.amount !== transfer.amount_in || out.currency !== transfer.currency_out || incoming.currency !== transfer.currency_in ||
      (incoming.transfer_fee_minor ?? 0) !== 0 ||
      (transfer.original_transactions && (transfer.original_transactions[0].id !== out.id || transfer.original_transactions[1].id !== incoming.id))) {
      throw new Error('Los importes de la transferencia no coinciden')
    }
  }
  const workspace = parsed as unknown as WorkspaceData
  validateObligationBook(workspace.obligations ?? [], workspace.obligationEvents ?? [], workspace.transactions.map(normalizeTransaction))
  workspace.transactions = workspace.transactions.map(normalizeTransaction)
  return workspace
}
