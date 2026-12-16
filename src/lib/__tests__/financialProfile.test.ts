import { describe, expect, it } from 'vitest'
import { createEmptyWorkspace } from '@/lib/emptyData'
import { financialProfileAmounts } from '@/lib/financialProfile'
import { createWorkspaceBackup, parseWorkspaceBackup } from '@/lib/workspaceBackup'

describe('planificación en su moneda original', () => {
  it('convierte estimaciones sin cambiar su significado al cambiar la moneda visible', () => {
    const profile = { ...createEmptyWorkspace().profile, primary_currency: 'USD' as const,
      financial_profile_currency: 'EUR' as const, monthly_estimated_income: 100, monthly_fixed_expenses: 40 }
    const fx = { usd: 1000, eur: 1200, usdt: 1000 }
    expect(financialProfileAmounts(profile, 'USD', fx)).toEqual({ income: 12000, expenses: 4800 })
    expect(financialProfileAmounts(profile, 'VES', fx)).toEqual({ income: 12000000, expenses: 4800000 })
    expect(financialProfileAmounts(profile, 'EUR', fx)).toEqual({ income: 10000, expenses: 4000 })
    const book = { ...createEmptyWorkspace(), profile }
    expect(parseWorkspaceBackup(JSON.stringify(createWorkspaceBackup(book))).profile.financial_profile_currency).toBe('EUR')
  })
  it('usa la moneda principal para perfiles anteriores y deja datos ausentes en cero', () => {
    const profile = { ...createEmptyWorkspace().profile, primary_currency: 'USD' as const, monthly_estimated_income: 10 }
    expect(financialProfileAmounts(profile, 'VES', { usd: 1000, usdt: 1000, eur: 1200 }))
      .toEqual({ income: 1000000, expenses: 0 })
  })
})
