import { describe, expect, it } from 'vitest'
import {
  MAX_AMOUNT, readMoneyField, moneyFieldMinor,
  applyPercent,
  centsOf,
  convertAmount,
  evaluateExpression,
  formatMoneyRaw,
  fromMinor,
  parseRateInput,
  parseDecimalInput,
  roundMoney,
  sanitizeEntry,
  toMinor,
} from '@/lib/money'

describe('money.ts — unidades menores y aritmética exacta', () => {
  it('lee coma o punto decimal sin interpretar entradas ambiguas', () => {
    expect(parseDecimalInput('12,50')).toBe(12.5)
    expect(parseDecimalInput('12.50')).toBe(12.5)
    expect(parseDecimalInput('919,8227', 6)).toBe(919.8227)
    expect(parseDecimalInput('-12,50', 2, true)).toBe(-12.5)
    for (const value of ['', '1.528,55', '1,528.55', '1e3', '12,345', '-1', 'abc12']) {
      expect(parseDecimalInput(value)).toBeNull()
    }
  })
  it('convierte entre unidades mayores y menores sin ruido de punto flotante', () => {
    expect(toMinor(0.1 + 0.2)).toBe(30)
    expect(toMinor(19.99)).toBe(1999)
    expect(toMinor(1528.55)).toBe(152855)
    expect(toMinor(Number.NaN)).toBe(0)
    expect(toMinor(Number.POSITIVE_INFINITY)).toBe(0)

    expect(fromMinor(152855)).toBe(1528.55)
    expect(fromMinor(Number.NaN)).toBe(0)
  })

  it('redondea y extrae centavos en BigInt con exactitud', () => {
    expect(roundMoney(0.1 + 0.2)).toBe(0.3)
    expect(centsOf(1528.55)).toBe(152855n)
    expect(centsOf(0.1 + 0.2)).toBe(30n)
  })

  it('interpreta tasas venezolanas con coma, punto y separador de miles', () => {
    expect(parseRateInput('919,8227')).toBe(919.8227)
    expect(parseRateInput('919.8227')).toBe(919.8227)
    expect(parseRateInput('1.000,50')).toBe(1000.5)
    expect(parseRateInput('1,066.89')).toBe(1066.89)
    expect(parseRateInput('')).toBeNull()
    expect(parseRateInput('0')).toBeNull()
    expect(parseRateInput('-10')).toBeNull()
    for (const invalid of ['1e3', '0x10', '1,2,3', 'Infinity', '930 Bs']) expect(parseRateInput(invalid)).toBeNull()
  })

  it('sanitiza y formatea entradas manuales del teclado monetario', () => {
    expect(sanitizeEntry('00125,456')).toBe('125.45')
    expect(sanitizeEntry('abc12.3')).toBe('12.3')
    expect(formatMoneyRaw('')).toBe('0,00')
    expect(formatMoneyRaw('1250.5')).toBe('1.250,50')
  })

  it('evalúa expresiones respetando precedencia y redondeando solo al final', () => {
    expect(evaluateExpression(['0.1', '+', '0.2'])).toEqual({ value: 0.3 })
    expect(evaluateExpression(['10', '+', '5', '*', '2'])).toEqual({ value: 20 })
    expect(evaluateExpression(['100', '/', '3'])).toEqual({ value: 33.33 })
    expect(evaluateExpression(['10', '/', '0'])).toEqual({
      error: 'No se puede dividir entre 0',
    })
    expect(evaluateExpression(['5', '-', '5'])).toEqual({
      error: 'El resultado debe ser mayor a 0',
    })
    expect(evaluateExpression([String(MAX_AMOUNT + 1)])).toEqual({
      error: 'El monto supera el límite permitido',
    })
    expect(evaluateExpression([])).toEqual({ error: 'Ingresa un monto' })
  })

  it('aplica porcentaje y convierte USD ↔ VES con tasa positiva', () => {
    expect(applyPercent('250')).toBe('2.5')
    expect(convertAmount(100, 'USD', 'VES', 930)).toBe(93000)
    expect(convertAmount(93000, 'VES', 'USD', 930)).toBe(100)
    expect(convertAmount(100, 'USD', 'VES', 0)).toBe(0)
  })
})

describe('importes escritos o pegados', () => {
  it.each(['1.528,55', '1,528.55', '-12', '1e3', 'USD 12', '1,234', '1000000000'])('no recorta %s', (raw) => {
    expect(readMoneyField(raw)).toBeNull()
    expect(moneyFieldMinor(raw)).toBe(0)
  })
  it('interpreta únicamente decimales completos dentro del límite', () => {
    expect(moneyFieldMinor('1528,55')).toBe(152855)
    expect(moneyFieldMinor('1528.55')).toBe(152855)
    expect(readMoneyField('0')).toBe(0)
  })
})
