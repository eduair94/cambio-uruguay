import { describe, expect, it } from 'vitest'
import { getConvertEntry, pesoAmountRows } from '../../utils/convert'

describe('pesoAmountRows', () => {
  it('lists the /convertir amounts of the currency with the best buy and sell', () => {
    const rows = pesoAmountRows('BRL', 7.5, 8.2)
    expect(rows.map(r => r.entry.amount)).toEqual([50, 100, 200, 500, 1000, 2000])
    const hundred = rows.find(r => r.entry.amount === 100)!
    expect(hundred.youGet).toBeCloseTo(750)
    expect(hundred.youPay).toBeCloseTo(820)
    // Every row links to a page that exists.
    for (const r of rows) expect(getConvertEntry(r.entry.slug)).toBeDefined()
  })

  it('is empty for a currency without conversion pages and never pesos to foreign', () => {
    expect(pesoAmountRows('XAU', 1, 2)).toEqual([])
    expect(pesoAmountRows('UYU', 1, 2)).toEqual([])
  })

  it('leaves a side empty without a reading', () => {
    const [first] = pesoAmountRows('EUR', null, 48)
    expect(first!.youGet).toBeNull()
    expect(first!.youPay).toBeCloseTo(first!.entry.amount * 48)
  })
})
