import { describe, expect, it } from 'vitest'
import {
  DEBIT_CARDS,
  DEBIT_RUBRIC,
  DEBIT_SOURCES,
  KIND_LABELS,
  NETWORK_LABELS,
  PREX_CASE,
  computeOverall,
  estimateIntlCost,
  getDebitCard,
  ASSUMED_SPREAD_PCT,
  overcostOf,
  purchaseExtra,
  spreadPctOf,
  rankedCards,
  type CardKind,
  type CardNetwork,
  type DebitCard,
  type DimId,
} from '../../utils/debitCards'
import { getYieldProduct } from '../../utils/yieldAccounts'

const DIM_IDS = new Set<DimId>([
  'comisionExterior',
  'spreadCambio',
  'saldoUSD',
  'rendimientoSaldo',
  'reputacion',
  'costo',
  'aceptacion',
  'recarga',
])
const KINDS = new Set<CardKind>(['banco', 'prepaga', 'fintech'])
const NETWORKS = new Set<CardNetwork>(['visa', 'mastercard', 'otro'])

describe('debitCards - rubric', () => {
  it('weights sum to 100', () => {
    expect(DEBIT_RUBRIC.reduce((s, d) => s + d.weight, 0)).toBe(100)
  })

  it('has unique dimension ids, all in DimId', () => {
    const ids = DEBIT_RUBRIC.map(d => d.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(DIM_IDS.has(id)).toBe(true)
  })

  it('every dimension has label, short, icon and description', () => {
    for (const d of DEBIT_RUBRIC) {
      expect(d.label.trim().length).toBeGreaterThan(2)
      expect(d.short.trim().length).toBeGreaterThan(2)
      expect(d.icon).toMatch(/^mdi-/)
      expect(d.what.trim().length).toBeGreaterThan(20)
    }
  })
})

describe('debitCards - catalogue integrity', () => {
  it('has a solid, comprehensive set of cards', () => {
    expect(DEBIT_CARDS.length).toBeGreaterThanOrEqual(9)
  })

  it('contains only cards with documented availability for residents of Uruguay', () => {
    const ids = DEBIT_CARDS.map(card => card.id)
    expect(ids).not.toContain('takenos')
    expect(ids).not.toContain('astropay')
  })

  it('every card has unique id, non-empty prose and valid enums', () => {
    const ids = DEBIT_CARDS.map(c => c.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const c of DEBIT_CARDS) {
      expect(c.name.trim().length).toBeGreaterThan(1)
      expect(c.issuer.trim().length).toBeGreaterThan(1)
      expect(c.bestFor.trim().length).toBeGreaterThan(10)
      expect(c.verdict.trim().length).toBeGreaterThan(20)
      expect(c.fxSpreadNote.trim().length).toBeGreaterThan(10)
      expect(c.feeNote.trim().length).toBeGreaterThan(10)
      expect(KINDS.has(c.kind)).toBe(true)
      expect(c.networks.length).toBeGreaterThan(0)
      for (const n of c.networks) expect(NETWORKS.has(n)).toBe(true)
    }
  })

  it('every card scores every dimension in 0–100', () => {
    for (const c of DEBIT_CARDS) {
      for (const d of DEBIT_RUBRIC) {
        const v = c.scores[d.id]
        expect(typeof v).toBe('number')
        expect(v).toBeGreaterThanOrEqual(0)
        expect(v).toBeLessThanOrEqual(100)
      }
    }
  })

  it('flags booleans exist and estimate/unknown figures are marked, not asserted', () => {
    for (const c of DEBIT_CARDS) {
      expect(typeof c.verified).toBe('boolean')
      expect(typeof c.estimate).toBe('boolean')
      expect(typeof c.ivaSobreComision).toBe('boolean')
      expect(typeof c.fundeaEnUsd).toBe('boolean')
      // a card without an official commission figure must not read as verified fact
      if (c.comisionExteriorPct === null) {
        expect(c.estimate || !c.verified).toBe(true)
      }
    }
  })

  it('every card cites at least one https source', () => {
    for (const c of DEBIT_CARDS) {
      expect(c.sources.length).toBeGreaterThan(0)
      for (const s of c.sources) {
        expect(s.url).toMatch(/^https:\/\/\S+$/)
        expect(s.label.trim().length).toBeGreaterThan(3)
        expect(s.publisher.trim().length).toBeGreaterThan(1)
      }
    }
  })

  it('has no duplicate source urls within a card', () => {
    for (const c of DEBIT_CARDS) {
      const urls = c.sources.map(s => s.url)
      expect(new Set(urls).size).toBe(urls.length)
    }
  })

  it('covers both bank debit and prepaid/fintech', () => {
    const kinds = new Set(DEBIT_CARDS.map(c => c.kind))
    expect(kinds.has('banco')).toBe(true)
    expect(kinds.has('prepaga') || kinds.has('fintech')).toBe(true)
  })

  it('metadata maps cover every used enum value', () => {
    for (const c of DEBIT_CARDS) {
      expect(KIND_LABELS[c.kind]).toBeTruthy()
      for (const n of c.networks) expect(NETWORK_LABELS[n]).toBeTruthy()
    }
  })
})

describe('debitCards - general sources', () => {
  it('has general sources, all https', () => {
    expect(DEBIT_SOURCES.length).toBeGreaterThan(0)
    for (const s of DEBIT_SOURCES) {
      expect(s.url).toMatch(/^https:\/\/\S+$/)
      expect(s.label.trim().length).toBeGreaterThan(3)
    }
  })
})

describe('debitCards - scoring', () => {
  const zero = Object.fromEntries(DEBIT_RUBRIC.map(d => [d.id, 0])) as Record<DimId, number>
  const full = Object.fromEntries(DEBIT_RUBRIC.map(d => [d.id, 100])) as Record<DimId, number>

  it('computeOverall maps 0→0 and 100→100', () => {
    expect(computeOverall(zero)).toBe(0)
    expect(computeOverall(full)).toBe(100)
  })

  it('computeOverall is the weighted average', () => {
    // only the top-weighted dimension at 100, rest 0 → weight/100 * 100 = weight
    const onlyComision = { ...zero, comisionExterior: 100 }
    const w = DEBIT_RUBRIC.find(d => d.id === 'comisionExterior')!.weight
    expect(computeOverall(onlyComision)).toBe(w)
  })

  it('rankedCards sorts by overall desc with 1-indexed rank', () => {
    const ranked = rankedCards()
    for (let i = 1; i < ranked.length; i++) {
      expect(ranked[i - 1]!.overall).toBeGreaterThanOrEqual(ranked[i]!.overall)
    }
    expect(ranked[0]?.rank).toBe(1)
    if (ranked.length) expect(ranked[ranked.length - 1]!.rank).toBe(ranked.length)
  })

  it('getDebitCard round-trips a real id', () => {
    const first = DEBIT_CARDS[0]
    if (first) expect(getDebitCard(first.id)?.id).toBe(first.id)
    expect(getDebitCard('__nope__')).toBeUndefined()
  })
})

describe('debitCards - estimateIntlCost reproduces the Prex case', () => {
  const card = {
    comisionExteriorPct: PREX_CASE.comisionPct,
    cargoFijoUsd: PREX_CASE.cargoFijoUsd,
    ivaSobreComision: true,
  }

  it('total in pesos reconstructs the ~$2.168 the user was charged', () => {
    const r = estimateIntlCost({
      purchaseUsd: PREX_CASE.purchaseUsd,
      card,
      fxVenta: PREX_CASE.fxVenta,
    })
    // 2,5% + USD 0,50 + IVA on the commission → ~52,12 USD → × 41,6 ≈ 2.168
    expect(r.subtotalUsd).toBeCloseTo(52.12, 1)
    expect(Math.abs(r.totalPesos - PREX_CASE.observedPesos)).toBeLessThanOrEqual(2)
  })

  it('with the wholesale mid rate, effective cost captures commission + spread (~6–7%)', () => {
    const r = estimateIntlCost({
      purchaseUsd: PREX_CASE.purchaseUsd,
      card,
      fxVenta: PREX_CASE.fxVenta,
      fxMid: PREX_CASE.fxMid,
    })
    expect(r.costoEfectivoPct).toBeGreaterThan(6)
    expect(r.costoEfectivoPct).toBeLessThan(8)
    expect(r.spreadPesos).not.toBeNull()
    expect(r.spreadPesos!).toBeGreaterThan(40)
  })

  it('without a mid rate, effective cost reflects only the commission (~4%) and spread is null', () => {
    const r = estimateIntlCost({
      purchaseUsd: PREX_CASE.purchaseUsd,
      card,
      fxVenta: PREX_CASE.fxVenta,
    })
    expect(r.costoEfectivoPct).toBeGreaterThan(3.5)
    expect(r.costoEfectivoPct).toBeLessThan(5)
    expect(r.spreadPesos).toBeNull()
  })

  it('never invents a fee for a card without an official commission figure', () => {
    const r = estimateIntlCost({
      purchaseUsd: 50,
      card: { comisionExteriorPct: null, cargoFijoUsd: null, ivaSobreComision: false },
      fxVenta: 41,
    })
    expect(r.comisionUsd).toBe(0)
    expect(r.ivaUsd).toBe(0)
    expect(r.totalPesos).toBe(Math.round(50 * 41))
  })
})

describe('debitCards - yield on an idle balance (2026 news)', () => {
  it('every card declares whether the balance earns anything', () => {
    for (const c of DEBIT_CARDS) {
      expect(typeof c.yieldOnBalance.available).toBe('boolean')
      expect(c.yieldOnBalance.label.trim().length).toBeGreaterThan(1)
      expect(c.yieldOnBalance.detail.trim().length).toBeGreaterThan(30)
    }
  })

  it('exactly the two issuers that launched a yield product in 2026 are flagged', () => {
    const paying = DEBIT_CARDS.filter(c => c.yieldOnBalance.available)
      .map(c => c.id)
      .sort()
    expect(paying).toEqual(['mercado-pago', 'prex'])
  })

  it('a card that pays points at a documented product, one that does not points at nothing', () => {
    for (const c of DEBIT_CARDS) {
      if (c.yieldOnBalance.available) {
        expect(c.yieldOnBalance.productId).toBeTruthy()
        expect(getYieldProduct(c.yieldOnBalance.productId!)).toBeDefined()
      } else {
        expect(c.yieldOnBalance.productId).toBeNull()
      }
    }
  })

  it('never calls the yield an "interés": Ley 19.210 art. 2 lit. E) forbids it on the balance', () => {
    // The page may quote the word to correct it, but the card data must not
    // assert that the balance pays interest.
    for (const c of DEBIT_CARDS) {
      expect(c.yieldOnBalance.detail.toLowerCase()).not.toMatch(
        /\bintereses? sobre (el|tu) saldo\b/
      )
    }
  })

  it('the yield dimension is a tiebreaker, not the ranking: no card wins on it alone', () => {
    const weight = DEBIT_RUBRIC.find(d => d.id === 'rendimientoSaldo')!.weight
    expect(weight).toBeGreaterThan(0)
    expect(weight).toBeLessThanOrEqual(12)
    // A peso yield must never outweigh what the page actually ranks: the cost of
    // buying in dollars (commission + FX spread).
    const cost = DEBIT_RUBRIC.filter(
      d => d.id === 'comisionExterior' || d.id === 'spreadCambio'
    ).reduce((s, d) => s + d.weight, 0)
    expect(cost).toBeGreaterThan(weight * 3)
  })

  it('Mercado Pago still ranks below the cheap cards despite paying a yield', () => {
    const ranked = rankedCards()
    const mp = ranked.find(c => c.id === 'mercado-pago')!
    const oca = ranked.find(c => c.id === 'oca-blue')!
    expect(mp.rank).toBeGreaterThan(oca.rank)
  })

  it('orders two cards with the same rounded score by the decimals, not by name', () => {
    const base = getDebitCard('prex')!
    // One point of the lightest dimension moves the score by less than half a point.
    const dim = DEBIT_RUBRIC.reduce((min, d) => (d.weight < min.weight ? d : min)).id
    const better = { ...base, id: 'z', name: 'Z', scores: { ...base.scores, [dim]: 51 } }
    const worse = { ...base, id: 'a', name: 'A', scores: { ...base.scores, [dim]: 50 } }
    const ranked = rankedCards([worse, better])
    expect(ranked[0]!.overall).toBe(ranked[1]!.overall)
    expect(ranked.map(c => c.id)).toEqual(['z', 'a'])
  })
})

describe('debitCards - what a purchase costs over its price', () => {
  const card = (over: Partial<DebitCard>) => ({
    ...getDebitCard('prex')!,
    spreadPct: undefined,
    ...over,
  })

  it('splits commission, IVA and margin, and they add up', () => {
    const extra = purchaseExtra(card({}), 50, 2)
    // 2,5 % + US$ 0,50 = 1,75; IVA 0,385 → 0,39; 2 % of 52,14 = 1,04
    expect(extra).toMatchObject({ commissionUsd: 1.75, ivaUsd: 0.39, spreadUsd: 1.04 })
    expect(extra.extraUsd).toBeCloseTo(3.18, 2)
    expect(extra.extraPct).toBeCloseTo(6.36, 1)
  })

  it('a balance in dollars skips the margin; an empty purchase costs its fixed fee and no NaN', () => {
    expect(purchaseExtra(card({}), 50, 0).spreadUsd).toBe(0)
    expect(purchaseExtra(card({}), 0, 0).extraPct).toBe(0)
  })

  it('a rate below the reference dollar lowers the total instead of being ignored', () => {
    const extra = purchaseExtra(card({}), 50, -2)
    expect(extra.spreadUsd).toBe(-1.04)
    expect(extra.extraUsd).toBeCloseTo(1.1, 2)
  })

  it('uses the margin an issuer publishes before the assumed one', () => {
    expect(spreadPctOf(getDebitCard('itau-debito')!)).toBe(3)
    expect(spreadPctOf(getDebitCard('prex')!)).toBe(ASSUMED_SPREAD_PCT)
  })

  it('a card without dollars never reads as free', () => {
    const free = { comisionExteriorPct: 0, cargoFijoUsd: null, ivaSobreComision: false }
    expect(overcostOf(card({ ...free, fundeaEnUsd: true }), 50)).toEqual({
      usd: 0,
      approximate: false,
    })
    expect(overcostOf(card({ ...free, fundeaEnUsd: false, spreadPct: 4 }), 50)).toEqual({
      usd: 2,
      approximate: true,
    })
    expect(overcostOf(card({ ...free, fundeaEnUsd: false }), 50).usd).toBeGreaterThan(0)
  })
})
