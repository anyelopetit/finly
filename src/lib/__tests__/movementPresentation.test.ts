import { describe, expect, it } from 'vitest'
import type { Transaction } from '@/types'
import { matchesMovementFilter, movementAmountInCurrency, movementLabel } from '@/lib/movementPresentation'

const movement = (nature: Transaction['nature'], extra: Partial<Transaction> = {}): Transaction => ({
  id: 'test', user_id: 'test', type: 'income', nature, settlement_status: 'settled',
  amount: 100, currency: 'USD', category_id: '', description: null, date: '2026-01-01',
  created_at: '2026-01-01', updated_at: '2026-01-01', ...extra,
})

describe('presentación de movimientos', () => {
  it('ordena importes en EUR con la tasa histórica o la vigente si falta', () => {
    const fallback = { usd: 930, usdt: 1000, eur: 1200 }
    const euro = movement('earnings', { currency: 'EUR', amount: 10000, exchange_rate: 930, eur_rate: 1100 })
    expect(movementAmountInCurrency(euro, 'USD', fallback)).toBe(11828)
    expect(movementAmountInCurrency({ ...euro, eur_rate: undefined }, 'USD', fallback)).toBe(12903)
  })
  it.each(['refund', 'internal_transfer', 'receivable_principal', 'payable_principal', 'write_off'] as const)(
    'mantiene %s fuera de ingresos y gastos reales', (nature) => {
      const tx = movement(nature)
      expect(matchesMovementFilter(tx, 'all')).toBe(true)
      expect(matchesMovementFilter(tx, 'income')).toBe(false)
      expect(matchesMovementFilter(tx, 'expense')).toBe(false)
      expect(movementLabel(tx)).toBeTruthy()
    },
  )
  it('distingue transferencias, intereses y estados pendientes', () => {
    expect(matchesMovementFilter(movement('internal_transfer'), 'transfer')).toBe(true)
    expect(matchesMovementFilter(movement('interest_cost'), 'expense')).toBe(true)
    expect(matchesMovementFilter(movement('earnings'), 'income')).toBe(true)
    expect(movementLabel(movement('consumption', { settlement_status: 'pending' }))).toBe('Pendiente')
    expect(movementLabel(movement('earnings', { settlement_status: 'cancelled' }))).toBe('Cancelado')
  })
})
