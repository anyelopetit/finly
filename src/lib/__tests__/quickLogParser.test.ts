import { describe, expect, it } from 'vitest'
import { parseQuickLog } from '@/lib/quickLogParser'

const accounts = [
  { id: 'banesco', name: 'Banesco', currency: 'VES' as const },
  { id: 'binance', name: 'Binance', currency: 'USDT' as const },
  { id: 'efectivo', name: 'Efectivo', currency: 'USD' as const },
]
const context = { accounts, activeAccountId: 'efectivo' }

describe('registro rápido determinista', () => {
  it.each([
    ['mercado 8,50 USD', 850, 'USD', 'consumption'],
    ['café 2.50 dólares', 250, 'USD', 'consumption'],
    ['pagué 120 Bs', 12000, 'VES', 'consumption'],
    ['taxi 6 USD', 600, 'USD', 'consumption'],
    ['comida 25 euros', 2500, 'EUR', 'consumption'],
    ['alquiler 350 USD', 35000, 'USD', 'consumption'],
    ['salario 900 USD', 90000, 'USD', 'earnings'],
    ['cobré 45 USD', 4500, 'USD', 'earnings'],
    ['recibí 100 USDT', 10000, 'USDT', 'earnings'],
    ['gasto 1.450,50 VES', 145050, 'VES', 'consumption'],
    ['compra 1,450.50 USD', 145050, 'USD', 'consumption'],
    ['mercado 1.450 VES', 145000, 'VES', 'consumption'],
    ['pagué 20 a Juan', 2000, 'USD', 'consumption'],
    ['presté 30 USD', 3000, 'USD', 'receivable_principal'],
    ['me prestaron 50 USD', 5000, 'USD', 'payable_principal'],
  ])('interpreta %s', (phrase, amount, currency, nature) => {
    expect(parseQuickLog(phrase, context)).toMatchObject({ amount, currency, nature, ambiguities: [] })
  })

  it('pide confirmar cada campo ambiguo sin adivinar', () => {
    expect(parseQuickLog('Juan 85', context).ambiguities.map((a) => a.field)).toContain('nature')
    expect(parseQuickLog('1.450 mercado', context).ambiguities).toContainEqual(
      expect.objectContaining({ field: 'amount', alternatives: ['145000', '145'], requiresConfirmation: true }))
    expect(parseQuickLog('2 cafés 8.50', context).ambiguities).toContainEqual(
      expect.objectContaining({ field: 'quantity_vs_total', alternatives: ['850', '1700'] }))
    expect(parseQuickLog('100 a Binance', context).ambiguities.map((a) => a.field)).toEqual(['account', 'currency'])
    expect(parseQuickLog('100 a Cuenta EUR', { accounts: [
      { id: 'eur', name: 'Cuenta EUR', currency: 'EUR' }, ...accounts,
    ], activeAccountId: 'efectivo' }).ambiguities.map((a) => a.field)).toEqual(['account', 'currency'])
    expect(parseQuickLog('mercado -10 USD', context).ambiguities[0].field).toBe('amount')
    expect(parseQuickLog('gasto 10 USD EUR', context).ambiguities[0].field).toBe('currency')
  })

  it('prioriza la selección manual, la frase, las reglas y el contexto', () => {
    const rules = [{ phrase: 'mercado', values: { account: 'banesco', currency: 'VES' as const, amount: 2000, nature: 'earnings' as const } }]
    expect(parseQuickLog('mercado 8 USD', { ...context, rules })).toMatchObject({
      account: 'banesco', currency: 'USD', amount: 800, nature: 'consumption',
    })
    const manual = { account: 'efectivo', currency: 'EUR' as const, amount: 999, nature: 'earnings' as const }
    expect(parseQuickLog('mercado 8 USD', { ...context, rules, manual })).toMatchObject(manual)
    expect(parseQuickLog('mercado 15', context).account).toBe('efectivo')
    expect(parseQuickLog('mercado en Banesco 20', context)).toMatchObject({ account: 'banesco', currency: 'VES' })
    expect(parseQuickLog('transferir 10 USDT de Banesco a Binance', context)).toMatchObject({
      account: 'banesco', targetAccount: 'binance', currency: 'USDT', nature: 'internal_transfer', ambiguities: [],
    })
  })

  it('resuelve las dudas con elecciones explícitas', () => {
    const manual = { account: 'efectivo', targetAccount: 'binance', currency: 'USDT' as const }
    expect(parseQuickLog('100 a Binance', { ...context, manual })).toMatchObject({
      amount: 10000, nature: 'internal_transfer', ambiguities: [],
    })
    expect(parseQuickLog('2 cafés 8.50', { ...context, manual: { amount: 1700 } })).toMatchObject({ amount: 1700, ambiguities: [] })
  })
})
