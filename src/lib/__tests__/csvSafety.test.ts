import { describe, expect, it } from 'vitest'
import { buildTransactionsCsv } from '../csv'
import { financialFixture } from './financialFixture'

describe('exportación para hojas de cálculo', () => {
  it('neutraliza fórmulas en texto libre y conserva importes negativos numéricos', () => {
    const book = financialFixture()
    const csv = buildTransactionsCsv([{ ...book.transactions[0], description: '=1+1' }],
      book.categories, book.accounts)
    expect(csv).toContain("'=1+1")
    const negative = buildTransactionsCsv([{ ...book.transactions[0], description: ' -SUM(A1:A2)' }],
      book.categories, book.accounts)
    expect(negative).toContain("' -SUM(A1:A2)")
  })
})
