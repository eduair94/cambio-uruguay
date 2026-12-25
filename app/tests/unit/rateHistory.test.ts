import { describe, expect, it } from 'vitest'
import { capMonths, lenderHistories, type CapEdition } from '../../server/utils/loanHistory'
import {
  RATE_HISTORY_SOURCES,
  capsAYearBefore,
  capsOn,
  conditionLabel,
  conditionValue,
  rateChange,
  rateSteps,
  signedPoints,
  type CapMonth,
  type ConditionChange,
  type RateReading,
} from '../../utils/rateHistory'
import { CONDITIONS } from '../../../classes/loantiers/conditions'

const own = (date: string, teaPct: number, teaMaxPct: number | null = null): RateReading => ({
  date,
  teaPct,
  teaMaxPct,
  source: 'https://verde.com.uy/tasas',
})
const archived = (date: string, teaPct: number, teaMaxPct: number | null = null): RateReading => ({
  ...own(date, teaPct, teaMaxPct),
  source: `https://web.archive.org/web/${date.replaceAll('-', '')}/https://verde.com.uy/tasas`,
})
const figures = (readings: RateReading[]) => rateSteps(readings).map(step => step.teaPct)

describe('rateSteps', () => {
  it('one step per different rate, with the first and the last day it was read', () => {
    const steps = rateSteps([own('2027-01-14', 30), own('2027-01-07', 32), own('2026-12-31', 32)])
    expect(steps.map(({ teaPct, date, until }) => [teaPct, date, until])).toEqual([
      [32, '2026-12-31', '2027-01-07'],
      [30, '2027-01-14', '2027-01-14'],
    ])
  })

  it('a figure read once between two others is another rate of the page, not a change', () => {
    expect(figures([own('2027-01-07', 32), own('2027-01-14', 19), own('2027-01-21', 32)])).toEqual([
      32,
    ])
    expect(
      figures([
        own('2027-01-07', 32),
        own('2027-01-14', 19),
        own('2027-01-21', 19),
        own('2027-01-28', 32),
      ])
    ).toEqual([32, 19, 32])
  })

  it('a copy of the archive always counts, and so does the latest reading', () => {
    expect(
      figures([archived('2024-04-01', 35), archived('2024-11-01', 29), own('2026-12-25', 25.5)])
    ).toEqual([35, 29, 25.5])
  })

  it('a range that opens at the same figure is a different rate', () => {
    expect(rateSteps([own('2027-01-07', 32), own('2027-01-14', 32, 78)])).toHaveLength(2)
  })
})

describe('rateChange', () => {
  const change = (...readings: RateReading[]) => rateChange({ steps: rateSteps(readings) })

  it('measures both ends in percentage points', () => {
    expect(
      change(archived('2024-04-01', 87.3, 147.5), own('2026-12-25', 54.8, 153.5))
    ).toMatchObject({
      lowest: -32.5,
      highest: 6,
      trend: 'mixto',
    })
  })

  it('says whether the rate fell, rose or stayed', () => {
    expect(change(own('2027-01-07', 39), own('2027-01-14', 39))!.trend).toBe('igual')
    expect(change(own('2027-01-07', 39, 87), own('2027-01-14', 32, 87))!.trend).toBe('baja')
    expect(change(own('2027-01-07', 39), own('2027-01-14', 42))!.trend).toBe('sube')
  })

  it('has nothing to compare after a single reading', () => {
    expect(change(own('2027-01-07', 39))).toBeNull()
  })

  it('writes the sign and no sign on zero', () => {
    expect([-32.5, 6, 0].map(signedPoints)).toEqual(['-32,5', '+6', '0'])
  })
})

describe('caps', () => {
  const caps = ['2025-06-01', '2025-10-01', '2026-02-01', '2026-12-01', '2027-01-01'].map(
    from => ({ from }) as CapMonth
  )

  it('the table in force is not the one already published for next month', () => {
    expect(capsOn(caps, '2026-12-25')!.from).toBe('2026-12-01')
    expect(capsOn(caps, '2027-01-01')!.from).toBe('2027-01-01')
  })

  it('compares with the newest table at least a year older', () => {
    expect(capsAYearBefore(caps, caps[3]!)!.from).toBe('2025-10-01')
    expect(capsAYearBefore(caps, caps[0]!)).toBeUndefined()
  })
})

describe('/api/loan-history', () => {
  it('names the lenders of the catalogue and leaves out what is not in it', () => {
    const lenders = lenderHistories({
      oca: [own('2026-12-25', 32, 78)],
      cerrada: [own('2026-12-25', 9)],
    })
    expect(lenders.map(({ id }) => id)).toEqual(['oca'])
    expect(lenders[0]!.name).toBe('OCA')
  })

  it('orders the four caps whatever order the backend sends', () => {
    const row = (bracket: 'menor10kUI' | 'mayor10kUI', cortoPlazo: boolean, media: number) => ({
      bracket,
      cortoPlazo,
      media,
    })
    const rows = [
      row('mayor10kUI', false, 40),
      row('menor10kUI', false, 30),
      row('mayor10kUI', true, 20),
      row('menor10kUI', true, 10),
    ]
    const edition: CapEdition = {
      vigenteDesde: '2026-12-01',
      periodo: 'agosto–octubre de 2026',
      rows,
      discountRows: rows,
      source: { url: 'https://www.bcu.gub.uy/x.pdf' },
    }
    const [caps] = capMonths([edition])
    expect(caps!.own).toEqual([15.5, 31, 46.5, 62])
    expect(caps!.withheld, 'withheld from the salary, the law allows less').toEqual([
      13, 26, 39, 52,
    ])
    expect(caps!.payroll).toEqual([12, 24, 36, 48])

    const pdf = { ...edition, source: { url: RATE_HISTORY_SOURCES[0]!.url } }
    expect(
      capMonths([edition, pdf, pdf]).map(({ source }) => source),
      'the PDF the BCU overwrites only holds the newest table'
    ).toEqual([edition.source.url, null, pdf.source.url])
  })
})

describe('conditions', () => {
  it('every condition the backend follows has a name here', () => {
    for (const condition of CONDITIONS) expect(conditionLabel(condition), condition).not.toBe('')
  })

  it('writes each value the way it is read', () => {
    const value = (condition: string, raw: string | number | boolean) =>
      conditionValue({ condition } as ConditionChange, raw)
    expect(value('maxAmountUyu', 150000)).toBe('$\u00A0150.000')
    expect(value('maxTermMonths', 36)).toBe('36 meses')
    expect(value('clearing', 'parcial')).toBe('Con condiciones')
    expect(value('originationFee', true)).toBe('Sí')
  })
})
