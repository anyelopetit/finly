import { describe, expect, it } from 'vitest'
import {
  DEFAULT_FX,
  convertMajor,
  convertMinor,
  normalizeRate,
  sumMinorIn,
  vesPerUnit,
  type FxSnapshot,
} from '@/lib/fx'

// Venezuelan reference snapshot: 1 USD = 930 VES, 1 USDT = 1.066,89 VES.
const FX: FxSnapshot = { usd: 930, usdt: 1066.89, eur: 1001.35 }

describe('fx.ts — conversión única por VES en unidades menores', () => {
  it('normaliza tasas válidas y descarta ceros, negativos y basura', () => {
    expect(normalizeRate(930)).toBe(930)
    expect(normalizeRate('1.066,89')).toBe(1066.89)
    expect(normalizeRate(0)).toBe(0)
    expect(normalizeRate(-5)).toBe(0)
    expect(normalizeRate('abc')).toBe(0)
    expect(normalizeRate(null)).toBe(0)
  })

  it('usa VES como base y cae en los valores por defecto cuando falta una tasa', () => {
    expect(vesPerUnit('VES', FX)).toBe(1)
    expect(vesPerUnit('USD', FX)).toBe(930)
    expect(vesPerUnit('USDT', FX)).toBe(1066.89)
    expect(vesPerUnit('EUR', FX)).toBe(1001.35)
    expect(vesPerUnit('USD', { usd: 0, usdt: 0 })).toBe(DEFAULT_FX.usd)
  })

  it('convierte USD ↔ VES respetando las escalas de 2 decimales', () => {
    // $100,00 = 10.000 centavos de USD → Bs. 93.000,00 = 9.300.000 centavos de VES
    expect(convertMinor(10000, 'USD', 'VES', FX)).toBe(9300000)
    expect(convertMinor(9300000, 'VES', 'USD', FX)).toBe(10000)
    expect(convertMinor(10000, 'USD', 'USD', FX)).toBe(10000)
    expect(convertMinor(Number.NaN, 'USD', 'VES', FX)).toBe(0)
  })

  it('convierte USD ↔ USDT pasando por VES sin inventar una tasa directa', () => {
    // 100 USD → 93.000 VES → 93.000 / 1.066,89 = 87,1687… USDT
    expect(convertMinor(10000, 'USD', 'USDT', FX)).toBe(8717)
    expect(convertMinor(8717, 'USDT', 'USD', FX)).toBe(10000)
  })

  it('convierte EUR con su propia cotización BCV', () => {
    // €100,00 = 10.000 centavos → Bs. 100.135,00 = 10.013.500 centavos
    expect(convertMinor(10000, 'EUR', 'VES', FX)).toBe(10013500)
    expect(convertMinor(10013500, 'VES', 'EUR', FX)).toBe(10000)
  })

  it('invariante #4: 100 USD + 93.000 VES + 100 USDT = 314,72 USD exactos', () => {
    const total = sumMinorIn(
      [
        { amount: 10000, currency: 'USD' },
        { amount: 9300000, currency: 'VES' },
        { amount: 10000, currency: 'USDT' },
      ],
      'USD',
      FX
    )
    expect(total).toBe(31472)
  })

  it('convierte valores en unidades mayores cuando el llamador las usa', () => {
    expect(convertMajor(100, 'USD', 'VES', FX)).toBe(93000)
    expect(convertMajor(100, 'USD', 'USDT', FX)).toBeCloseTo(87.1692, 3)
  })
})
