import { describe, expect, it } from 'vitest'
import { mergeLenders, tierSnapshot, withCheckedRates } from '../../server/utils/loansMerge'
import { isStaleRate, LENDERS, rateLabel, type PublishedRate } from '../../utils/loans'

const rate = (over: Partial<PublishedRate> = {}): PublishedRate => ({
  teaPct: 32,
  teaMaxPct: 78,
  isTea: true,
  plusVat: true,
  sourceUrl: 'https://oca.uy/prestamos/',
  period: '2026-11',
  conflict: null,
  scrapedAt: '2026-12-24T09:00:00.000Z',
  ...over,
})

describe('mergeLenders', () => {
  it('overlays the checked rate, with its source and date, onto the seed catalogue', () => {
    const oca = mergeLenders({ oca: rate() }).find(l => l.id === 'oca')!
    expect(oca.teaPct).toBe(32)
    expect(oca.rate).toEqual(rate())
    expect(rateLabel(oca)).toMatch(/^32–78/)
  })

  it('keeps every seed lender, unconfirmed, when no live rates are present', () => {
    const out = mergeLenders()
    expect(out).toHaveLength(LENDERS.length)
    expect(out.every(l => !l.rate)).toBe(true)
    expect(rateLabel(out.find(l => l.teaPct != null)!)).toMatch(/^≈ /)
  })

  it('without a checked rate shows the one the ranking shows, range included', () => {
    const cash = mergeLenders({}, [{ id: 'cash', teaPct: 54.8, teaMaxPct: 153.5 }]).find(
      l => l.id === 'cash'
    )!
    expect(rateLabel(cash)).toBe('≈ 54,8–153,5\u00A0%')
  })
})

describe('amounts and terms', () => {
  const [seed] = LENDERS
  const merged = (patch: { maxAmountUyu?: number; maxTermMonths?: number }) =>
    mergeLenders({}, [{ id: seed!.id, ...patch }])[0]!

  it('are the ones of the weekly reading', () => {
    expect(merged({ maxAmountUyu: 777000, maxTermMonths: 84 })).toMatchObject({
      maxAmount: 777000,
      maxTermMonths: 84,
    })
  })

  it('stay when the reading does not say them', () => {
    expect(merged({}).maxTermMonths).toBe(seed!.maxTermMonths)
  })
})

describe('withCheckedRates', () => {
  it('moves only the rate of the weekly patch and adds the lenders it lacks', () => {
    const weekly = [{ id: 'oca', teaPct: 31.2, teaMaxPct: null, maxTermMonths: 48 }]
    const out = withCheckedRates(weekly, { oca: rate(), itau: rate({ plusVat: null }) })
    expect(out[0]).toEqual({
      id: 'oca',
      teaPct: 32,
      teaMaxPct: 78,
      sourceUrl: rate().sourceUrl,
      ivaOnInterest: true,
      maxTermMonths: 48,
    })
    expect(out[1]).toEqual({
      id: 'itau',
      teaPct: 32,
      teaMaxPct: 78,
      sourceUrl: rate().sourceUrl,
    })
  })

  it('changes nothing when the backend has no rates', () => {
    const weekly = [{ id: 'oca', teaPct: 31.2 }]
    expect(withCheckedRates(weekly, undefined)).toEqual(weekly)
  })
})

describe('tierSnapshot', () => {
  it('publishes the checked rates even without a weekly snapshot', () => {
    expect(tierSnapshot(null, { oca: rate() })).toMatchObject({
      asOf: '',
      confirmed: ['oca'],
      patches: [{ id: 'oca', teaPct: 32 }],
    })
  })

  it('says that nothing is confirmed when the backend does not answer, and null with no source', () => {
    const weekly = { key: 'k', asOf: '2026-12-20', model: 'm', patches: [], changes: [] }
    expect(tierSnapshot(weekly, undefined)).toEqual({
      ...weekly,
      confirmed: [],
    })
    expect(tierSnapshot(null, undefined)).toBeNull()
  })
})

describe('isStaleRate', () => {
  it('asks for a clarification after 45 days', () => {
    const read = Date.parse(rate().scrapedAt)
    expect(isStaleRate(rate(), read + 40 * 86_400_000)).toBe(false)
    expect(isStaleRate(rate(), read + 46 * 86_400_000)).toBe(true)
  })
})
