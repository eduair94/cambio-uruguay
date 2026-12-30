import { describe, expect, it } from 'vitest'
import { householdTaxLateFine } from '../../utils/householdTax'

describe('/tributos-domiciliarios-montevideo', () => {
  it('la multa crece 0,5 % por día y queda en 15 % desde el día 30 (artículo 53)', () => {
    expect(householdTaxLateFine(1000, 1)).toBe(5)
    expect(householdTaxLateFine(1000, 29)).toBe(145)
    expect(householdTaxLateFine(1000, 30)).toBe(150)
    expect(householdTaxLateFine(1000, 400)).toBe(150)
    expect(householdTaxLateFine(1234.56, 10)).toBe(61.73)
  })

  it('sin importe o sin atraso no hay cuenta', () => {
    for (const [amount, days] of [
      [0, 10],
      [-500, 10],
      [1000, 0],
      [1000, -3],
      [1000, 0.4],
      [Number.NaN, 10],
      [1000, Number.POSITIVE_INFINITY],
    ] as const)
      expect(householdTaxLateFine(amount, days)).toBeNull()
  })
})
