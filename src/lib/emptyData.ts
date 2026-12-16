import type { FinancialObligation, ObligationEvent } from '@/types'
import {
  DEFAULT_CATEGORIES,
  type Account,
  type Category,
  type Debt,
  type Goal,
  type Profile,
  type Transaction,
  type Transfer,
  type ExchangeRateRecord,
} from '@/types'

const SEED_TIMESTAMP = '2026-01-01T00:00:00.000Z'

/**
 * System categories are not demo data: they are the starter catalog every
 * workspace needs so a brand-new user can register a movement immediately.
 */
export const createSystemCategories = (): Category[] =>
  DEFAULT_CATEGORIES.map((category, index) => ({
    ...category,
    id: `cat-${index + 1}`,
    user_id: null,
    created_at: SEED_TIMESTAMP,
  }))

export const createEmptyProfile = (): Profile => {
  const today = new Date().toISOString().split('T')[0]
  return {
    id: 'user-local',
    display_name: '',
    email: '',
    primary_currency: 'USD',
    initial_balance_usd: 0,
    initial_balance_ves: 0,
    tracking_start_date: today,
    is_financial_profile_calibrated: false,
    created_at: SEED_TIMESTAMP,
    updated_at: SEED_TIMESTAMP,
  }
}

export interface WorkspaceData {
  profile: Profile
  accounts: Account[]
  categories: Category[]
  transactions: Transaction[]
  transfers: Transfer[]
  goals: Goal[]
  debts: Debt[]
  obligations?: FinancialObligation[]
  obligationEvents?: ObligationEvent[]
  rateHistory?: ExchangeRateRecord[]
  moneyUnit?: 'minor'
}

/**
 * A workspace with no personal data. Categories stay because they are the
 * system catalog, not user data.
 */
export const createEmptyWorkspace = (): WorkspaceData => ({
  profile: createEmptyProfile(),
  accounts: [],
  categories: createSystemCategories(),
  transactions: [],
  transfers: [],
  goals: [],
  debts: [],
  obligations: [],
  obligationEvents: [],
  moneyUnit: 'minor',
})
