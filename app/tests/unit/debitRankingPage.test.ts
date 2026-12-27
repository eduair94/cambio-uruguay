import { describe, expect, it } from 'vitest'
import {
  DEBIT_FEATURE_OPTIONS,
  DEBIT_KIND_OPTIONS,
  DEBIT_RANKING,
  DEBIT_RANKING_FAQS,
  filterDebitCards,
} from '../../utils/debitRankingPage'

const ids = (kinds: Parameters<typeof filterDebitCards>[1]['kinds'], features = [] as const) =>
  filterDebitCards(DEBIT_RANKING, { kinds, features }).map(card => card.id)

describe('the filters of the debit ranking', () => {
  it('nothing chosen shows every card, in its order', () => {
    expect(ids([])).toEqual(DEBIT_RANKING.map(card => card.id))
  })

  it('kinds add up and features narrow down', () => {
    const together = ids(['prepaga', 'fintech']).length
    expect(together).toBe(ids(['prepaga']).length + ids(['fintech']).length)
    const both = filterDebitCards(DEBIT_RANKING, { kinds: [], features: ['dolares', 'rinde'] })
    for (const card of both) {
      expect(card.fundeaEnUsd && card.yieldOnBalance.available, card.id).toBe(true)
    }
    expect(both.length).toBeGreaterThan(0)
  })

  it('every option finds some card and leaves some out', () => {
    for (const { id } of DEBIT_KIND_OPTIONS) expect(ids([id]).length, id).toBeGreaterThan(0)
    for (const { id } of DEBIT_FEATURE_OPTIONS) {
      const found = filterDebitCards(DEBIT_RANKING, { kinds: [], features: [id] }).length
      expect(found, id).toBeGreaterThan(0)
      expect(found, id).toBeLessThan(DEBIT_RANKING.length)
    }
  })
})

it('the first answer names the first card', () => {
  expect(DEBIT_RANKING_FAQS[0]!.answer).toContain(DEBIT_RANKING[0]!.name)
})
