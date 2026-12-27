import { describe, expect, it } from 'vitest'
import { DEBIT_CARDS } from '../../utils/debitCards'
import {
  ISSUER_REPUTATION,
  issuerReputation,
  materialChanges,
  redditScore,
  reputationScore,
  storeRating,
  type IssuerReputation,
} from '../../utils/issuerReputation'

const people = (over: Partial<IssuerReputation>): IssuerReputation => ({
  reddit: null,
  android: null,
  ios: null,
  ...over,
})

describe('issuer reputation', () => {
  it('few opinions stay near the middle, many move it', () => {
    const few = redditScore({ net: -100, opinions: 5 })
    const many = redditScore({ net: -100, opinions: 500 })
    expect(few).toBeGreaterThan(40)
    expect(many).toBeLessThan(5)
    expect(redditScore({ net: 0, opinions: 300 })).toBe(50)
  })

  it('averages the two stores without letting the bigger one win', () => {
    const app = people({ android: { rating: 5, count: 1_000_000 }, ios: { rating: 3, count: 10 } })
    expect(storeRating(app)).toBe(4)
    expect(storeRating(people({}))).toBeNull()
  })

  it('uses the source there is, and the middle when there is none', () => {
    expect(reputationScore(people({ ios: { rating: 5, count: 10 } }))).toBe(100)
    expect(reputationScore(people({ ios: { rating: 1, count: 10 } }))).toBe(0)
    expect(reputationScore(people({}))).toBe(50)
    expect(reputationScore(undefined)).toBe(50)
  })

  it('a small move is not worth a new snapshot', () => {
    const snapshot = (rating: number) => ({
      asOf: '2026-01-01',
      issuers: { a: people({ ios: { rating, count: 10 } }) },
    })
    expect(materialChanges(snapshot(4), snapshot(4.1))).toEqual([])
    expect(materialChanges(snapshot(4), snapshot(4.5))).toEqual(['a'])
  })

  it('the published snapshot covers every card of the ranking, and its score is that one', () => {
    expect(ISSUER_REPUTATION.asOf).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    for (const card of DEBIT_CARDS) {
      const reputation = issuerReputation(card.id)
      expect(reputation?.reddit ?? reputation?.android ?? reputation?.ios, card.id).toBeTruthy()
      expect(card.scores.reputacion, card.id).toBe(reputationScore(reputation))
    }
  })
})
