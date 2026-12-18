// ============================================================
// Finly — Core TypeScript Types
// ============================================================

// USD, VES and EUR (reference) are part of the free tier; USDT is a Plus currency.
export type Currency = 'USD' | 'VES' | 'USDT' | 'EUR'

export type TransactionType = 'income' | 'expense'

/**
 * Money is stored as integer minor units (cents) everywhere in the app.
 * `amount: 1250` means 12.50 in its currency. Never store floats.
 */

export type CategoryGroup = 'income' | 'expense'

// ----- Categories -----

export interface Category {
  id: string
  name: string
  icon: string
  color: string
  group: CategoryGroup
  type?: CategoryGroup
  user_id: string | null // null = default system category
  budget_limit?: number | null
  subcategories?: string[]
  tags?: string[]
  created_at: string
}

export interface CreateCategoryInput {
  name: string
  icon: string
  color: string
  group?: CategoryGroup
  type?: CategoryGroup
  budget_limit?: number | null
  subcategories?: string[]
  tags?: string[]
}

export const DEFAULT_CATEGORIES: Omit<Category, 'id' | 'user_id' | 'created_at'>[] = [
  // Income categories
  {
    name: 'Salario',
    icon: 'payments',
    color: '#4d6700',
    group: 'income',
    subcategories: ['Quincena', 'Bono', 'Liquidación'],
  },
  {
    name: 'Independiente',
    icon: 'work',
    color: '#4d6700',
    group: 'income',
    subcategories: ['Freelance', 'Consultoría', 'Honorarios'],
  },
  {
    name: 'Negocio',
    icon: 'storefront',
    color: '#4d6700',
    group: 'income',
    subcategories: ['Ventas', 'Comisiones', 'Servicios'],
  },
  {
    name: 'Otros ingresos',
    icon: 'add_circle',
    color: '#4d6700',
    group: 'income',
    subcategories: ['Remesas', 'Regalos', 'Intereses'],
  },
  // Expense categories
  {
    name: 'Alimentación',
    icon: 'restaurant',
    color: '#ba1a1a',
    group: 'expense',
    subcategories: ['Supermercado', 'Carnicería', 'Frutas y Verduras', 'Panadería'],
  },
  {
    name: 'Transporte',
    icon: 'directions_car',
    color: '#7653c8',
    group: 'expense',
    subcategories: ['Gasolina', 'Mantenimiento', 'Taxi/Yummy/Ridery', 'Repuestos'],
  },
  {
    name: 'Vivienda',
    icon: 'home',
    color: '#574397',
    group: 'expense',
    subcategories: ['Alquiler', 'Condominio', 'Reparaciones'],
  },
  {
    name: 'Servicios',
    icon: 'bolt',
    color: '#7653c8',
    group: 'expense',
    subcategories: ['Internet Fibra', 'Luz / Corpoelec', 'Agua', 'Telefonía'],
  },
  {
    name: 'Salud',
    icon: 'favorite',
    color: '#ba1a1a',
    group: 'expense',
    subcategories: ['Farmacia', 'Consultas', 'Seguro / Emergencias'],
  },
  {
    name: 'Entretenimiento',
    icon: 'sports_esports',
    color: '#5d39ae',
    group: 'expense',
    subcategories: ['Streaming', 'Cine', 'Juegos', 'Salidas'],
  },
  {
    name: 'Compras',
    icon: 'shopping_bag',
    color: '#7653c8',
    group: 'expense',
    subcategories: ['Ropa', 'Electrónica', 'Hogar'],
  },
  {
    name: 'Educación',
    icon: 'school',
    color: '#574397',
    group: 'expense',
    subcategories: ['Cursos', 'Libros', 'Colegiatura'],
  },
  {
    name: 'Deudas',
    icon: 'account_balance',
    color: '#ba1a1a',
    group: 'expense',
    subcategories: ['Tarjetas', 'Préstamos familiares', 'Cuotas'],
  },
  {
    name: 'Cafeterías',
    icon: 'local_cafe',
    color: '#7653c8',
    group: 'expense',
    subcategories: ['Café diario', 'Meriendas', 'Pan'],
  },
  {
    name: 'Comida a domicilio',
    icon: 'delivery_dining',
    color: '#ba1a1a',
    group: 'expense',
    subcategories: ['Almuerzo trabajo', 'Cena fin de semana', 'Antojos'],
  },
  {
    name: 'Otros gastos',
    icon: 'more_horiz',
    color: '#494452',
    group: 'expense',
    subcategories: ['Imprevistos', 'Donaciones', 'Trámites'],
  },
]

// ----- Accounts -----

export type AccountType =
  | 'cash'
  | 'bank_ve'
  | 'bank_us'
  | 'p2p_crypto'
  | 'digital_wallet'
  | 'other'

export interface Account {
  id: string
  user_id: string
  name: string
  type: AccountType
  provider: string // e.g. 'Binance', 'Zelle', 'Banesco', 'BDV', 'Mercantil', 'Bancamiga', 'Provincial', 'PayPal', 'Zinli', 'Ubii', 'Wally', 'Efectivo USD', 'Efectivo VES'
  currency: Currency // 'USD' | 'VES' | 'USDT'
  initial_balance: number // minor units
  initial_balance_known?: boolean
  color: string
  icon: string
  account_number?: string | null
  is_archived?: boolean
  is_primary?: boolean
  created_at: string
  updated_at: string
}

export interface CreateAccountInput {
  name: string
  type: AccountType
  provider: string
  currency: Currency
  initial_balance: number
  initial_balance_known?: boolean
  account_number?: string | null
  color?: string
  icon?: string
}

// ----- Transactions -----

export type RateSource = 'SEED' | 'BCV' | 'BINANCE_P2P' | 'BANCO' | 'MANUAL'

export type TransactionNature = 'consumption' | 'earnings' | 'internal_transfer' | 'refund' |
  'receivable_principal' | 'payable_principal' | 'interest_cost' | 'write_off'
export type SettlementStatus = 'pending' | 'settled' | 'cancelled'

export interface Transaction {
  id: string
  user_id: string
  type: TransactionType
  nature: TransactionNature
  settlement_status: SettlementStatus
  linked_transaction_id?: string | null
  obligation_id?: string | null
  budget_pool?: 'operating' | 'emergency' | null
  transfer_fee_minor?: number
  amount: number // minor units, always positive
  currency: Currency
  category_id: string
  category?: Category
  description: string | null
  date: string // ISO date string YYYY-MM-DD
  // Exchange rate snapshot at movement creation
  exchange_rate?: number // VES per 1 USD, e.g. 919.8227
  market_rate?: number // VES per 1 USDT at creation (market / P2P)
  eur_rate?: number
  exchange_rate_source?: RateSource
  exchange_rate_date?: string // effective date of the rate (YYYY-MM-DD)
  equivalent_amount?: number // converted amount in minor units (opposite currency)
  time?: string | null // optional HH:mm, only when the user sets a time
  account_id?: string | null // optional account selection
  subcategory?: string | null
  tags?: string[]
  // Transfers are two linked legs; both are excluded from income/expense totals.
  transfer_id?: string | null
  transfer_direction?: 'out' | 'in' | null
  created_at: string
  updated_at: string
}

export interface CreateTransactionInput {
  type: TransactionType
  nature?: TransactionNature
  settlement_status?: SettlementStatus
  linked_transaction_id?: string | null
  obligation_id?: string | null
  budget_pool?: 'operating' | 'emergency' | null
  amount: number // minor units
  currency: Currency
  category_id: string
  description?: string
  date: string
  exchange_rate?: number
  market_rate?: number
  eur_rate?: number
  exchange_rate_source?: RateSource
  exchange_rate_date?: string
  equivalent_amount?: number
  time?: string | null
  account_id?: string | null
  subcategory?: string
  tags?: string[]
}

// ----- Transfers -----

/**
 * A transfer is one operation with two linked transaction legs.
 * Deleting it removes both legs, so the ledger can never keep half a move.
 */
export type TransferTransitState = 'initiated' | 'debited_in_transit' | 'completed' | 'failed_reverted'

export interface AccountBalanceBreakdown {
  ledgerBalance: number
  pendingOutflow: number
  availableBalance: number
  pendingInflow: number
}

export interface Transfer {
  transit_state?: TransferTransitState // Older transfers are completed.
  id: string
  user_id: string
  from_account_id: string
  to_account_id: string
  amount_out: number // minor units in `currency_out` (excludes fee)
  currency_out: Currency
  amount_in: number // minor units in `currency_in`
  currency_in: Currency
  fee_amount: number // minor units in `currency_out`
  fx_spread_minor?: number // signed difference in source currency
  original_transactions?: [Transaction, Transaction]
  exchange_rate: number // VES per 1 USD snapshot
  market_rate: number // VES per 1 USDT snapshot
  eur_rate?: number
  exchange_rate_source: RateSource
  exchange_rate_date: string
  note: string | null
  date: string
  created_at: string
  updated_at: string
}

export interface CreateTransferInput {
  transit_state?: 'initiated'
  request_id?: string
  from_account_id: string
  to_account_id: string
  /** Amount the destination should receive, in `to` account currency major units. */
  amount: number
  /** Gross source debit in major units, including fee and exchange difference. */
  source_total?: number
  fee?: number
  note?: string
  date: string
  exchange_rate?: number
  market_rate?: number
  eur_rate?: number
  exchange_rate_source?: RateSource
  exchange_rate_date?: string
}

export interface LinkTransferOptions {
  outTxId: string
  inTxId: string
  policy: 'fx_spread' | 'full_fee' | 'custom_fee'
  feeMinor?: number
  exchange_rate?: number
  market_rate?: number
  eur_rate?: number
}

// ----- Savings Goals -----

export interface Goal {
  id: string
  user_id: string
  name: string
  emoji: string
  target_amount: number // minor units
  currency: Currency
  deadline: string | null // ISO date string
  created_at: string
  updated_at: string
  contributions?: GoalContribution[]
}

export interface GoalContribution {
  id: string
  goal_id: string
  user_id: string
  amount: number // minor units
  currency: Currency
  note: string | null
  date: string
  created_at: string
}

export interface CreateGoalInput {
  name: string
  emoji: string
  target_amount: number // minor units
  currency: Currency
  deadline?: string
}

// ----- Financial obligations -----

export type ObligationKind = 'receivable' | 'payable' | 'bnpl'
export type ObligationEventType = 'disbursement' | 'collection' | 'payment' | 'interest' | 'write_off' | 'adjustment'
export interface ObligationInstallment {
  id: string
  amountMinor: number
  dueDate: string | null
}
export interface FinancialObligation {
  id: string
  userId: string
  kind: ObligationKind
  counterparty: string
  currency: Currency
  principalMinor: number
  expectedTotalMinor: number
  installments: ObligationInstallment[]
  createdAt: string
  updatedAt: string
  legacyDebtId?: string
  scheduleRequestIds?: string[]
  reversedOperationIds?: string[]
}
export interface ObligationEvent {
  id: string
  obligationId: string
  installmentId: string
  operationId: string
  type: ObligationEventType
  amountMinor: number // In obligation currency.
  currency: Currency
  transactionId: string | null
  date: string
  fx: { usd: number; usdt: number; eur: number }
  legacy?: boolean
}
export interface CreateObligationInput {
  requestId: string
  kind: ObligationKind
  counterparty: string
  currency: Currency
  principalMinor: number
  expectedTotalMinor: number
  installments: Array<{ amountMinor: number; dueDate: string | null }>
}
export interface ObligationPaymentInput {
  requestId: string
  obligationId: string
  installmentId: string
  amountMinor: number // In the account currency.
  accountId: string
  date: string
  fx: { usd: number; usdt: number; eur: number }
}

// ----- Debts -----

export interface Debt {
  id: string
  user_id: string
  name: string
  initial_amount: number // minor units
  currency: Currency
  creditor: string | null
  due_date: string | null
  created_at: string
  updated_at: string
  payments?: DebtPayment[]
}

export interface DebtPayment {
  id: string
  debt_id: string
  user_id: string
  amount: number // minor units
  currency: Currency
  date: string
  note: string | null
  created_at: string
}

export interface CreateDebtInput {
  name: string
  initial_amount: number // minor units
  currency: Currency
  creditor?: string
  due_date?: string
}

// ----- Exchange Rates -----

export interface ExchangeRateRecord {
  id: string
  source: RateSource
  currency: 'USD' | 'EUR' | 'USDT' | 'CNY'
  price: number // VES per unit (e.g. 919.8227)
  bid?: number // only P2P
  ask?: number // only P2P
  effective_date: string // YYYY-MM-DD
  fetched_at: string // ISO timestamp
  is_stale?: boolean
}

/**
 * One independent quote per currency. A stale USDT quote must never invalidate
 * a fresh BCV USD rate, and vice versa.
 */
export interface RateQuote {
  currency: Currency
  rateToVES: number
  source: 'BCV' | 'BINANCE_P2P' | 'MANUAL' | 'SEED'
  effectiveAt: string // YYYY-MM-DD
  fetchedAt: string // ISO 8601
  status: 'fresh' | 'stale' | 'manual' | 'unavailable'
}

export interface ExchangeRate {
  id: string
  from_currency: Currency
  to_currency: Currency
  rate: number // e.g. 919.82 means 1 USD = 919.82 VES
  source: RateSource | string
  date: string
  created_at: string
}

// ----- User Profile -----

export type FinancialPriority =
  | 'emergency_fund'
  | 'debt_payoff'
  | 'investing'
  | 'savings_goal'

export interface Profile {
  id: string
  display_name: string
  email: string
  primary_currency: Currency
  initial_balance_usd: number
  initial_balance_ves: number
  tracking_start_date: string
  // Financial diagnosis calibration
  monthly_estimated_income?: number
  monthly_fixed_expenses?: number
  financial_profile_currency?: Currency
  financial_priority?: FinancialPriority
  is_financial_profile_calibrated?: boolean
  created_at: string
  updated_at: string
}

// ----- Financial Calculations -----

export interface MonthlyFinancials {
  year: number
  month: number
  total_income: number // minor units
  total_expenses: number // minor units
  balance: number // minor units
  savings_rate: number
  currency: Currency
}

export interface CategoryBreakdown {
  category: Category
  total: number // minor units
  percentage: number
  count: number
}

// ----- Insights -----

export interface Insight {
  id: string
  type: 'savings_rate' | 'category_spike' | 'goal_progress' | 'positive_trend' | 'budget_warning'
  message: string
  value?: number
  badge?: string
}
