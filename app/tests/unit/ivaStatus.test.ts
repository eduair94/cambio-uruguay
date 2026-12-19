import { describe, expect, it } from 'vitest'
import {
  getReverifyState,
  IVA_RULES,
  pendingSeasonStartYear,
  resolveIvaStatus,
  toISODate,
} from '../../utils/ivaStatus'

const d = (iso: string) => new Date(`${iso}T00:00:00Z`)

describe('toISODate', () => {
  it('formats a date as UTC YYYY-MM-DD', () => {
    expect(toISODate(d('2026-06-21'))).toBe('2026-06-21')
  })
})

describe('resolveIvaStatus — confirmed base reduction', () => {
  it('is 9 points before 2026-10-01', () => {
    expect(resolveIvaStatus(d('2026-06-21')).baseReductionPoints).toBe(9)
    expect(resolveIvaStatus(d('2026-09-30')).baseReductionPoints).toBe(9)
  })

  it.each(['2026-10-01', '2026-10-23', '2027-01-01', '2027-04-30'])(
    'keeps nine points on %s under Decreto 235/026',
    date => {
      expect(resolveIvaStatus(d(date)).baseReductionPoints).toBe(9)
    }
  )

  it.each(['2027-05-01', '2028-01-01'])(
    'does not publish an unverified rate on %s after the extension expires',
    date => {
      expect(resolveIvaStatus(d(date)).baseReductionPoints).toBeNull()
    }
  )

  it('always reports hotel lodging at 0%', () => {
    expect(resolveIvaStatus(d('2026-06-21')).hotelPct).toBe(0)
  })
})

describe('resolveIvaStatus — seasonal full exemption', () => {
  it('is active inside the encoded 2025/2026 window', () => {
    const s = resolveIvaStatus(d('2026-03-01'))
    expect(s.seasonalActive).toBe(true)
    expect(s.seasonalWindow?.decree).toBe('220/025')
  })

  it('is active on the window boundaries (inclusive)', () => {
    expect(resolveIvaStatus(d('2025-11-15')).seasonalActive).toBe(true)
    expect(resolveIvaStatus(d('2026-04-30')).seasonalActive).toBe(true)
  })

  it('is inactive in the off-season (June)', () => {
    expect(resolveIvaStatus(d('2026-06-21')).seasonalActive).toBe(false)
    expect(resolveIvaStatus(d('2026-06-21')).seasonalWindow).toBeNull()
  })

  it('is active inside the 2026/2027 window of Decreto 271/026, boundaries included', () => {
    const s = resolveIvaStatus(d('2026-12-19'))
    expect(s.seasonalActive).toBe(true)
    expect(s.seasonalWindow).toEqual({ start: '2026-11-15', end: '2027-04-30', decree: '271/026' })
    expect(resolveIvaStatus(d('2026-11-15')).seasonalActive).toBe(true)
    expect(resolveIvaStatus(d('2027-04-30')).seasonalActive).toBe(true)
  })

  it('is inactive between the two windows and after the last one', () => {
    expect(resolveIvaStatus(d('2026-11-14')).seasonalActive).toBe(false)
    expect(resolveIvaStatus(d('2027-05-01')).seasonalActive).toBe(false)
  })

  it('is inactive next summer until a new window is encoded', () => {
    // Dec 2027 has no encoded window yet -> not active (watchdog should flag it).
    expect(resolveIvaStatus(d('2027-12-01')).seasonalActive).toBe(false)
  })
})

describe('pendingSeasonStartYear', () => {
  it('returns this year Oct–Dec', () => {
    expect(pendingSeasonStartYear(d('2026-10-15'))).toBe(2026)
    expect(pendingSeasonStartYear(d('2026-12-31'))).toBe(2026)
  })
  it('returns last year Jan–Apr', () => {
    expect(pendingSeasonStartYear(d('2026-02-01'))).toBe(2025)
  })
  it('returns null in the off-season May–Sep', () => {
    expect(pendingSeasonStartYear(d('2026-06-21'))).toBeNull()
    expect(pendingSeasonStartYear(d('2026-09-15'))).toBeNull()
  })
})

describe('getReverifyState', () => {
  it('requires renewal after the base extension even with otherwise fresh research', () => {
    const lastDay = getReverifyState(d('2027-04-30'), '2027-04-30')
    expect(lastDay.reasons.join(' ')).not.toMatch(/Base reduction/)
    const expired = getReverifyState(d('2027-05-01'), '2027-04-30')
    expect(expired.needsReverify).toBe(true)
    expect(expired.reasons).toEqual(['Base reduction extension ended on 2027-04-30'])
  })

  it('does not flag in June 2026 when just researched (off-season, fresh)', () => {
    const r = getReverifyState(d('2026-06-21'), '2026-06-21')
    expect(r.needsReverify).toBe(false)
    expect(r.reasons).toHaveLength(0)
  })

  it('does not flag inside the confirmed 2025/2026 window', () => {
    expect(getReverifyState(d('2026-02-01'), '2026-06-21').needsReverify).toBe(false)
  })

  it('flags the unconfirmed next summer once the calendar reaches October', () => {
    const r = getReverifyState(d('2027-10-15'), '2027-06-21')
    expect(r.needsReverify).toBe(true)
    expect(r.reasons.join(' ')).toMatch(/Summer 2027\/2028/)
  })

  it('flags an unconfirmed summer in December', () => {
    const r = getReverifyState(d('2027-12-01'), '2027-10-01')
    expect(r.needsReverify).toBe(true)
    expect(r.reasons.join(' ')).toMatch(/Summer 2027\/2028/)
  })

  it('flags stale facts independently of the season', () => {
    // Off-season + last verified > 6 months ago -> stale reason only.
    const r = getReverifyState(d('2026-09-15'), '2025-01-01')
    expect(r.needsReverify).toBe(true)
    expect(r.reasons.join(' ')).toMatch(/overdue/i)
    expect(r.reasons.join(' ')).not.toMatch(/Summer/)
  })

  it('clears once the next window is encoded (rules-driven)', () => {
    // Summer 2026/2027 is encoded (Decreto 271/026): with fresh facts nothing is pending.
    expect(IVA_RULES.seasonalWindows).toHaveLength(2)
    expect(getReverifyState(d('2026-12-19'), '2026-12-19')).toEqual({
      needsReverify: false,
      reasons: [],
    })
  })
})
