import { describe, expect, it } from 'vitest'
import {
  safetyAirbags,
  safetyCardLabel,
  safetyCardLine,
  safetyTestName,
  safetyTestSentence,
  safetyVersionLabel,
} from '../../utils/carSafety'
import type { PublicCarSafety, PublicCarSafetyTest } from '../../utils/carsPublic'

const test = (overrides: Partial<PublicCarSafetyTest>): PublicCarSafetyTest => ({
  stars: null,
  adult: 5,
  child: 5,
  year: 2019,
  protocol: 2016,
  title: 'Chevrolet New Onix Plus + 6 Airbags',
  url: 'https://www.latinncap.com/es/resultado/chevrolet-new-onix-plus-6-airbags',
  note: null,
  ...overrides,
})
const safety = (
  current: PublicCarSafetyTest[],
  older: PublicCarSafetyTest[] = []
): PublicCarSafety => ({
  current,
  older,
  readAt: '2026-12-03T05:23:00.000Z',
})

describe('the safety block copy', () => {
  it('names the tested car without the airbags or the VIN', () => {
    expect(safetyTestName('Seat Ibiza + 6 Airbags (desde 01/09/2018) VIN VSSZZZKJZKR021211')).toBe(
      'Seat Ibiza'
    )
    expect(safetyTestSentence(test({}))).toBe(
      'Ensayo 2019 del Chevrolet New Onix Plus con 6 airbags.'
    )
    expect(
      safetyTestSentence(test({ title: 'Volkswagen Gol Trend 1.6 - NO Airbags', year: 2010 }))
    ).toBe('Ensayo 2010 del Volkswagen Gol Trend 1.6, sin airbags.')
    expect(safetyAirbags('Chevrolet Meriva GL Plus + 1 Airbag')).toBe('1 airbag')
  })

  it('tells two versions of the same year apart (comp case 4)', () => {
    const since = test({
      title: 'Hyundai HB20 + 2 Airbags (desde agosto de 2013)',
      adult: 4,
      child: 3,
      year: 2013,
    })
    const before = test({ title: 'Hyundai HB20 + 2 Airbags', adult: 3, child: 3, year: 2013 })
    expect(safetyVersionLabel(since, [since, before])).toBe('Desde agosto de 2013 · 2 airbags')
    expect(safetyVersionLabel(before, [since, before])).toBe('Antes · 2 airbags')
    expect(safetyVersionLabel(test({ title: 'RAM 700 + 2 Airbags' }), [])).toBe(
      'Otra versión · 2 airbags'
    )
  })
})

describe('the card line', () => {
  it('shows the single rating of the new protocol', () => {
    const line = safetyCardLine(
      safety([test({ stars: 2, adult: null, child: null, year: 2025, protocol: 2020 })])
    )
    expect(line).toEqual({ kind: 'single', stars: 2, year: 2025 })
    expect(safetyCardLabel(line!)).toBe('Latin NCAP 2025: 2 de 5 estrellas')
  })

  it('shows adult and child for the old protocols', () => {
    const line = safetyCardLine(safety([test({ adult: 0, child: 3, year: 2017 })]))
    expect(line).toEqual({ kind: 'split', adult: 0, child: 3, year: 2017 })
    expect(safetyCardLabel(line!)).toBe(
      'Latin NCAP 2017: ocupante adulto 0 de 5 estrellas, ocupante infantil 3 de 5 estrellas'
    )
  })

  it('stays out of the card with versions or a re-test: the detail lives in the quick view', () => {
    expect(safetyCardLine(safety([test({}), test({ adult: 4 })]))).toBeNull()
    expect(safetyCardLine(safety([test({})], [test({ year: 2014 })]))).toBeNull()
    expect(safetyCardLine(null)).toBeNull()
  })
})
