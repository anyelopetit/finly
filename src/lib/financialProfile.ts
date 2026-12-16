import type { Currency, Profile } from '@/types'
import { convertMinor, type FxSnapshot } from '@/lib/fx'
import { toMinor } from '@/lib/money'

export function financialProfileAmounts(profile: Profile, currency: Currency, fx: FxSnapshot) {
  const source = profile.financial_profile_currency ?? profile.primary_currency
  const convert = (amount: number | undefined) => convertMinor(toMinor(amount ?? 0), source, currency, fx)
  return { income: convert(profile.monthly_estimated_income), expenses: convert(profile.monthly_fixed_expenses) }
}
