// The v2 discount alerts: one tracked id per benefit over the merged catalog (Bankos + Tengui), a
// ledger of active ids with fingerprints, and who hears about what. docs/app/DESCUENTOS_FUENTES.md,
// «Alertas».
import { describe, expect, it } from 'vitest'
import {
  INACTIVE_MAX_DAYS,
  UNCONFIRMED_KIND_NOTE,
  bankosAlertEmail,
  bankosPairCount,
  diffAlertLedger,
  emailGroups,
  kinguiPresent,
  newsForSubscriber,
  notificationFor,
  readLedger,
  trackedOffers,
  trimLedger,
  type AlertLedger,
  type AlertLedgerEntry,
  type OfferMove,
} from '../../utils/bankosAlerts'
import type { CatalogData, CatalogPair, DiscountOffer } from '../../utils/discountCatalog'

const TODAY = '2026-12-20'
const MVD: [number, number] = [-56.19, -34.905]
const PDE: [number, number] = [-54.95, -34.96] // Punta del Este, Maldonado

function offer(id: string, extra: Partial<DiscountOffer> = {}): DiscountOffer {
  return {
    id,
    bankId: 'itau',
    cardLabel: 'Visa Infinite',
    productIds: ['p1'],
    percentage: 20,
    extra: null,
    text: '20% de descuento',
    kind: 'credit',
    days: [2],
    daysConfirmed: true,
    startsAt: null,
    endsAt: '2027-01-31',
    branchScope: null,
    termsUrl: null,
    conditions: ['Tope $ 500 por mes'],
    history: [],
    source: 'kingui',
    ...extra,
  }
}

function bankosPair(text = '15% con crédito', extra: Partial<CatalogPair> = {}): CatalogPair {
  return {
    creditDescription: text,
    debitDescription: null,
    hasCredit: true,
    hasDebit: false,
    availableDays: [1, 2, 3],
    ...extra,
  }
}

function catalog(
  bankBrands: CatalogData['bankBrands'],
  extra: Partial<CatalogData> = {}
): CatalogData {
  return {
    brands: {
      superx: { brandId: 'superx', name: 'Super X' },
      cafey: { brandId: 'cafey', name: 'Café Y' },
    },
    locations: {
      l1: { locationId: 'l1', brandId: 'superx', location: { coordinates: MVD } },
      l2: { locationId: 'l2', brandId: 'superx', location: { coordinates: PDE } },
    },
    bankBrands,
    brandLocations: { superx: ['l1', 'l2'] },
    ...extra,
  }
}

/** Pairs that never move: a removal elsewhere is then a small share, not a thin run. */
const STABLE: CatalogData['bankBrands'] = {
  brou: Object.fromEntries(['f1', 'f2', 'f3', 'f4'].map(id => [id, bankosPair(`${id} 10%`)])),
}

const run = (data: CatalogData, ledger: AlertLedger | null, kingui = true, today = TODAY) =>
  diffAlertLedger(trackedOffers(data), ledger, { today, kinguiPresent: kingui })

/** Seed, then return the ledger: the starting point of most cases. */
function seeded(data: CatalogData, kingui = true): AlertLedger {
  const diff = run(data, null, kingui, '2026-12-19')
  if (diff.status !== 'seeded') throw new Error('expected a seed')
  return diff.ledger
}

function ok(diff: ReturnType<typeof run>) {
  if (diff.status !== 'ok') throw new Error(`expected ok, got ${diff.status}`)
  return diff
}

const events = (moves: readonly OfferMove[]) => moves.map(m => `${m.event}:${m.offerId}`)

describe('identity: one tracked id per benefit', () => {
  it('a pair with Tengui offers is tracked by its offers, never also by the Bankos text', () => {
    const data = catalog({
      itau: { superx: { ...bankosPair(), source: 'both', offers: [offer('o1'), offer('o2')] } },
    })
    const ids = trackedOffers(data).map(t => t.offerId)
    expect(ids).toEqual(['itau~superx~o1', 'itau~superx~o2'])
    expect(trackedOffers(data).every(t => t.ns === 'kingui')).toBe(true)
  })

  it('a pair without offers is tracked per card kind from the Bankos text', () => {
    const data = catalog({
      itau: {
        superx: bankosPair('15% crédito', { hasDebit: true, debitDescription: '10% débito' }),
      },
    })
    const tracked = trackedOffers(data)
    expect(tracked.map(t => [t.offerId, t.kind, t.text])).toEqual([
      ['itau~superx~bankos~c', 'credit', '15% crédito'],
      ['itau~superx~bankos~d', 'debit', '10% débito'],
    ])
  })

  it('a kind with no text is not a benefit', () => {
    const data = catalog({ itau: { superx: bankosPair('x', { hasCredit: false }) } })
    expect(trackedOffers(data)).toEqual([])
  })

  it('counts the Bankos side and knows whether Tengui is in', () => {
    const data = catalog({
      itau: {
        superx: bankosPair(),
        cafey: { ...bankosPair(), source: 'kingui', offers: [offer('o1')] },
      },
    })
    expect(bankosPairCount(data)).toBe(1)
    expect(kinguiPresent('ok', data)).toBe(true)
    expect(kinguiPresent('stale', data)).toBe(true)
    expect(kinguiPresent('expired', data)).toBe(false)
    expect(kinguiPresent('ok', catalog({ itau: { superx: bankosPair() } }))).toBe(false)
  })
})

describe('the first run after the migration', () => {
  it('seeds every benefit and announces nothing', () => {
    const data = catalog({
      itau: { superx: { ...bankosPair(), offers: [offer('o1')] }, cafey: bankosPair() },
    })
    const diff = run(data, null)
    expect(diff.status).toBe('seeded')
    if (diff.status !== 'seeded') return
    expect(diff.tracked).toBe(2)
    expect(diff.ledger.kinguiSeeded).toBe(true)
    expect(diff.ledger.entries.every(e => e.active && e.seen === TODAY)).toBe(true)
  })

  it('a ledger seeded without Tengui seeds Tengui in silence the first time it shows up', () => {
    const before = catalog({ itau: { superx: bankosPair() } })
    const ledger = seeded(before, false)
    expect(ledger.kinguiSeeded).toBe(false)
    const after = catalog({
      itau: {
        superx: { ...bankosPair(), offers: [offer('o1')] },
        cafey: { ...bankosPair(), source: 'kingui', offers: [offer('o9')] },
      },
    })
    const diff = ok(run(after, ledger))
    expect(diff.moves).toEqual([])
    expect(diff.ledger.kinguiSeeded).toBe(true)
  })
})

describe('what is announced', () => {
  const base = catalog({ ...STABLE, itau: { superx: { ...bankosPair(), offers: [offer('o1')] } } })
  const withOffer = (o: DiscountOffer) =>
    catalog({ ...STABLE, itau: { superx: { ...bankosPair(), offers: [o] } } })
  const none = catalog({ ...STABLE, itau: {} })

  it('nothing when nothing moved', () => {
    expect(ok(run(base, seeded(base))).moves).toEqual([])
  })

  it('a new offer', () => {
    const data = catalog({
      ...STABLE,
      itau: { superx: { ...bankosPair(), offers: [offer('o1'), offer('o2', { percentage: 30 })] } },
    })
    expect(events(ok(run(data, seeded(base))).moves)).toEqual(['new:itau~superx~o2'])
  })

  it.each([
    ['percentage', { percentage: 25 }],
    ['products', { productIds: ['p1', 'p2'] }],
    ['conditions', { conditions: ['Tope $ 800 por mes'] }],
    ['days', { days: [2, 4] }],
    ['days confirmed', { days: null, daysConfirmed: false }],
    ['start date', { startsAt: '2026-12-22' }],
    ['end date', { endsAt: '2027-02-28' }],
  ] as const)('a change of %s', (_, change) => {
    const diff = ok(run(withOffer(offer('o1', change as Partial<DiscountOffer>)), seeded(base)))
    expect(events(diff.moves)).toEqual(['changed:itau~superx~o1'])
  })

  it('spacing, case and order of the conditions are not a change', () => {
    const before = withOffer(offer('o1', { conditions: ['Tope $ 500', 'Sólo presencial'] }))
    const after = withOffer(offer('o1', { conditions: ['sólo  presencial ', 'TOPE $ 500'] }))
    expect(ok(run(after, seeded(before))).moves).toEqual([])
  })

  it('a change of the Bankos text or days', () => {
    const before = catalog({ itau: { cafey: bankosPair('15%') } })
    expect(
      events(ok(run(catalog({ itau: { cafey: bankosPair('20%') } }), seeded(before))).moves)
    ).toEqual(['changed:itau~cafey~bankos~c'])
    const days = catalog({ itau: { cafey: bankosPair('15%', { availableDays: [5] }) } })
    expect(events(ok(run(days, seeded(before))).moves)).toEqual(['changed:itau~cafey~bankos~c'])
  })

  it('a removal goes inactive and says nothing', () => {
    const diff = ok(run(none, seeded(base)))
    expect(diff.moves).toEqual([])
    expect(diff.inactivated).toBe(1)
    expect(diff.ledger.entries.filter(e => e.bankId === 'itau')).toEqual([
      expect.objectContaining({ offerId: 'itau~superx~o1', active: false, seen: '2026-12-19' }),
    ])
  })

  it('a return is announced as "volvió"', () => {
    const gone = ok(run(none, seeded(base))).ledger
    const back = ok(run(base, gone, true, '2026-12-21'))
    expect(events(back.moves)).toEqual(['back:itau~superx~o1'])
  })

  it('A→B→A is two changes', () => {
    const b = withOffer(offer('o1', { percentage: 25 }))
    const first = ok(run(b, seeded(base)))
    expect(events(first.moves)).toEqual(['changed:itau~superx~o1'])
    const second = ok(run(base, first.ledger, true, '2026-12-21'))
    expect(events(second.moves)).toEqual(['changed:itau~superx~o1'])
  })

  it('a pair that was gone and returns under the other source is "volvió", not "nuevo"', () => {
    const bankosOnly = catalog({ ...STABLE, itau: { cafey: bankosPair() } })
    const gone = ok(run(none, seeded(bankosOnly))).ledger
    const viaTengui = catalog({
      ...STABLE,
      itau: { cafey: { ...bankosPair(), source: 'kingui', offers: [offer('o5')] } },
    })
    expect(events(ok(run(viaTengui, gone)).moves)).toEqual(['back:itau~cafey~o5'])
  })
})

describe('the same benefit seen by another source', () => {
  it('Bankos text → Tengui offers re-seeds the pair in silence', () => {
    const bankosOnly = catalog({ itau: { superx: bankosPair() } })
    const both = catalog({
      itau: { superx: { ...bankosPair(), offers: [offer('o1'), offer('o2')] } },
    })
    const diff = ok(run(both, seeded(bankosOnly)))
    expect(diff.moves).toEqual([])
    expect(diff.reseeded).toBe(1)
    const active = diff.ledger.entries.filter(e => e.active).map(e => e.offerId)
    expect(active).toEqual(['itau~superx~o1', 'itau~superx~o2'])
  })

  it('Tengui offers → Bankos text (while Tengui is in) also re-seeds in silence', () => {
    const bankosOnly = catalog({
      itau: { superx: bankosPair(), cafey: { ...bankosPair(), offers: [offer('o7')] } },
    })
    const ledger = seeded(
      catalog({
        itau: {
          superx: { ...bankosPair(), offers: [offer('o1')] },
          cafey: { ...bankosPair(), offers: [offer('o7')] },
        },
      })
    )
    const diff = ok(run(bankosOnly, ledger))
    expect(diff.moves).toEqual([])
    expect(diff.reseeded).toBe(1)
  })
})

describe('a Tengui outage is not news', () => {
  const full = catalog({
    itau: {
      superx: { ...bankosPair(), source: 'both', offers: [offer('o1')] },
      cafey: bankosPair('15%'),
    },
    oca: {
      superx: { ...bankosPair(), source: 'kingui', offers: [offer('o3', { bankId: 'oca' })] },
    },
  })
  // What the merged catalog is without Tengui: Bankos alone.
  const bankosOnly = catalog({ itau: { superx: bankosPair(), cafey: bankosPair('15%') } })

  it('Tengui-tracked pairs stay exactly as they were; Bankos-tracked ones are still diffed', () => {
    const ledger = seeded(full)
    const changed = catalog({ itau: { superx: bankosPair(), cafey: bankosPair('25%') } })
    const diff = ok(run(changed, ledger, false))
    expect(events(diff.moves)).toEqual(['changed:itau~cafey~bankos~c'])
    expect(diff.held).toBe(2)
    const tengui = (entries: AlertLedgerEntry[]) => entries.filter(e => e.ns === 'kingui')
    expect(tengui(diff.ledger.entries)).toEqual(tengui(ledger.entries))
    expect(diff.ledger.entries.some(e => e.offerId.includes('superx~bankos'))).toBe(false)
  })

  it('and its return announces nothing', () => {
    const during = ok(run(bankosOnly, seeded(full), false)).ledger
    const after = ok(run(full, during, true, '2026-12-21'))
    expect(after.moves).toEqual([])
    expect(after.inactivated).toBe(0)
  })
})

describe('thin run guard', () => {
  it('a catalog far thinner than the ledger is skipped, not read as removals', () => {
    const brands = Object.fromEntries(
      Array.from({ length: 10 }, (_, i) => [`b${i}`, bankosPair(`${i}%`)])
    )
    const ledger = seeded(catalog({ itau: brands }))
    const five = Object.fromEntries(Object.entries(brands).slice(0, 5))
    expect(run(catalog({ itau: five }), ledger)).toEqual({
      status: 'thin',
      current: 5,
      previous: 10,
    })
    const seven = Object.fromEntries(Object.entries(brands).slice(0, 7))
    expect(ok(run(catalog({ itau: seven }), ledger)).inactivated).toBe(3)
  })
})

describe('offers that end on schedule', () => {
  // Measured 2026-12-19: 1,715 of the 3,471 offers of the source end on 2026-12-31.
  const monthEnd = (n: number, endsAt: string | null) =>
    Object.fromEntries(
      Array.from({ length: n }, (_, i) => [
        `m${i}`,
        bankosPair('10%', { source: 'both', offers: [offer(`o${i}`, { endsAt })] }),
      ])
    )

  it('a month-end expiry is not a thin run: they go quiet and the ledger moves on', () => {
    const before = catalog({ itau: monthEnd(8, '2026-12-31'), ...STABLE })
    const ledger = seeded(before)
    // 1 January: the eight offers are gone (the merge drops what is past its end date).
    const after = catalog({ ...STABLE })
    const diff = ok(run(after, ledger, true, '2027-01-01'))
    expect(diff.moves).toEqual([])
    expect(diff.inactivated).toBe(8)
    expect(diff.ledger.entries.filter(e => e.active)).toHaveLength(4)
  })

  it('the same drop BEFORE the end date is still a thin run', () => {
    const before = catalog({ itau: monthEnd(8, '2026-12-31'), ...STABLE })
    const ledger = seeded(before)
    expect(run(catalog({ ...STABLE }), ledger, true, '2026-12-21').status).toBe('thin')
  })

  it('and so is the same drop of offers without an end date', () => {
    const before = catalog({ itau: monthEnd(8, null), ...STABLE })
    const ledger = seeded(before)
    expect(run(catalog({ ...STABLE }), ledger, true, '2027-01-01').status).toBe('thin')
  })

  it('a renewed offer keeps its new end date in the ledger', () => {
    const start = catalog({ itau: monthEnd(1, '2026-12-31'), ...STABLE })
    const renewed = catalog({ itau: monthEnd(1, '2027-01-31'), ...STABLE })
    const diff = ok(run(renewed, seeded(start), true, '2026-12-30'))
    expect(events(diff.moves)).toEqual(['changed:itau~m0~o0'])
    expect(diff.ledger.entries.find(e => e.offerId === 'itau~m0~o0')?.ends).toBe('2027-01-31')
  })
})

describe('the Bankos text fingerprint', () => {
  it('case, accents and punctuation are not a change; a number is', () => {
    const base = catalog({
      itau: { superx: bankosPair('15% de descuento con crédito.') },
      ...STABLE,
    })
    const ledger = seeded(base)
    const reworded = catalog({
      itau: { superx: bankosPair('15 % de Descuento, con credito') },
      ...STABLE,
    })
    expect(ok(run(reworded, ledger)).moves).toEqual([])
    const raised = catalog({
      itau: { superx: bankosPair('20% de descuento con crédito.') },
      ...STABLE,
    })
    expect(events(ok(run(raised, ledger)).moves)).toEqual(['changed:itau~superx~bankos~c'])
  })
})

describe('the ledger stays bounded', () => {
  const entry = (offerId: string, active: boolean, seen: string): AlertLedgerEntry => ({
    offerId,
    bankId: 'itau',
    brandId: 'superx',
    ns: 'bankos',
    fp: 'x',
    active,
    seen,
  })

  it('drops inactive ids older than the window, never active ones', () => {
    const kept = trimLedger(
      [
        entry('a', true, '2020-01-01'),
        entry('b', false, '2026-12-01'),
        entry('c', false, '2026-01-01'),
      ],
      TODAY
    )
    expect(kept.map(e => e.offerId)).toEqual(['a', 'b'])
    expect(INACTIVE_MAX_DAYS).toBe(180)
  })

  it('caps the inactive ids, most recently seen first', () => {
    const kept = trimLedger(
      [
        entry('old', false, '2026-12-01'),
        entry('new', false, '2026-12-10'),
        entry('mid', false, '2026-12-05'),
      ],
      TODAY,
      180,
      2
    )
    expect(kept.map(e => e.offerId)).toEqual(['new', 'mid'])
  })

  it('reads a stored ledger defensively', () => {
    expect(readLedger(null)).toBeNull()
    expect(readLedger({ pairs: [] })).toBeNull()
    const ledger = readLedger({
      entries: [entry('a', true, TODAY), { offerId: 'b' }, null],
      kinguiSeeded: true,
    })
    expect(ledger?.entries.map(e => e.offerId)).toEqual(['a'])
    expect(ledger?.kinguiSeeded).toBe(true)
  })
})

// --- Who hears about which move --------------------------------------------------------------------

function move(extra: Partial<OfferMove> & Pick<OfferMove, 'offerId'>): OfferMove {
  return {
    event: 'new',
    bankId: 'itau',
    brandId: 'superx',
    kind: 'credit',
    text: '20% de descuento',
    places: { anywhere: true, departments: [] },
    ...extra,
  }
}

describe('newsForSubscriber', () => {
  const credit = { cards: ['itau_credit'] }

  it('several moved offers of one pair are one line, with the strongest event', () => {
    const news = newsForSubscriber(
      [
        move({ offerId: 'itau~superx~o1', event: 'changed' }),
        move({ offerId: 'itau~superx~o2', event: 'new', text: '30%' }),
        move({ offerId: 'itau~superx~o3', event: 'back' }),
      ],
      credit
    )
    expect(news).toEqual([
      { bankId: 'itau', brandIds: ['superx'], events: { superx: 'new' }, texts: { superx: '30%' } },
    ])
    const backOverChanged = newsForSubscriber(
      [move({ offerId: 'a', event: 'changed' }), move({ offerId: 'b', event: 'back' })],
      credit
    )
    expect(backOverChanged[0]!.events).toEqual({ superx: 'back' })
  })

  it('matches the card kind; an unconfirmed kind goes to either card and says so', () => {
    const moves = [
      move({ offerId: 'c', brandId: 'superx', kind: 'credit' }),
      move({ offerId: 'd', brandId: 'cafey', kind: 'debit' }),
      move({ offerId: 'u', brandId: 'barz', kind: 'unknown', text: '10%' }),
    ]
    const debitOnly = newsForSubscriber(moves, { cards: ['itau_debit'] })
    expect(debitOnly[0]!.brandIds).toEqual(['barz', 'cafey'])
    expect(debitOnly[0]!.texts!.barz).toBe(`10% ${UNCONFIRMED_KIND_NOTE}`)
    expect(newsForSubscriber(moves, { cards: ['itau_credit'] })[0]!.brandIds).toEqual([
      'barz',
      'superx',
    ])
    expect(newsForSubscriber(moves, { cards: ['brou_credit'] })).toEqual([])
  })

  it('departments: empty is all of Uruguay; otherwise a store has to be in one of them', () => {
    const inMaldonado = move({
      offerId: 'm',
      places: { anywhere: false, departments: ['Maldonado'] },
    })
    expect(newsForSubscriber([inMaldonado], credit)).toHaveLength(1)
    expect(newsForSubscriber([inMaldonado], { ...credit, alertDepartments: [] })).toHaveLength(1)
    expect(
      newsForSubscriber([inMaldonado], { ...credit, alertDepartments: ['Maldonado'] })
    ).toHaveLength(1)
    expect(newsForSubscriber([inMaldonado], { ...credit, alertDepartments: ['Salto'] })).toEqual([])
    const nowhere = move({ offerId: 'n', places: { anywhere: true, departments: [] } })
    expect(newsForSubscriber([nowhere], { ...credit, alertDepartments: ['Salto'] })).toHaveLength(1)
  })
})

describe('places of a tracked benefit', () => {
  const places = (data: CatalogData) =>
    Object.fromEntries(trackedOffers(data).map(t => [t.offerId, t.places]))

  it('every store of the brand, each in its department', () => {
    expect(places(catalog({ itau: { superx: bankosPair() } }))['itau~superx~bankos~c']).toEqual({
      anywhere: false,
      departments: ['Maldonado', 'Montevideo'],
    })
  })

  it('a scoped offer and onlyLocationIds keep it to those stores', () => {
    const data = catalog({
      itau: {
        superx: {
          ...bankosPair(),
          onlyLocationIds: ['l2'],
          offers: [offer('o1', { branchScope: 'Maldonado', locationIds: ['l2'] })],
        },
        cafey: { ...bankosPair(), onlyLocationIds: ['l1'] },
      },
    })
    expect(places(data)['itau~superx~o1']).toEqual({ anywhere: false, departments: ['Maldonado'] })
    expect(places(data)['itau~cafey~bankos~c']).toEqual({
      anywhere: false,
      departments: ['Montevideo'],
    })
  })

  it('a scope that could not be placed is tied to no department (and not to everyone)', () => {
    const data = catalog({
      itau: {
        superx: {
          ...bankosPair(),
          offers: [offer('o1', { branchScope: 'Centro', locationIds: [] })],
        },
      },
    })
    const p = places(data)['itau~superx~o1']!
    expect(p).toEqual({ anywhere: false, departments: [] })
    expect(
      newsForSubscriber([move({ offerId: 'x', places: p })], {
        cards: ['itau_credit'],
        alertDepartments: ['Montevideo'],
      })
    ).toEqual([])
    expect(
      newsForSubscriber([move({ offerId: 'x', places: p })], { cards: ['itau_credit'] })
    ).toHaveLength(1)
  })

  it('a brand without a located store is not tied to a place', () => {
    expect(places(catalog({ itau: { cafey: bankosPair() } }))['itau~cafey~bankos~c']).toEqual({
      anywhere: true,
      departments: [],
    })
  })

  it('a store whose department is unknown counts for nobody with a filter', () => {
    const data = catalog(
      { itau: { superx: bankosPair() } },
      {
        locations: {
          l9: { locationId: 'l9', brandId: 'superx', location: { coordinates: [-58.38, -34.6] } },
        },
        brandLocations: { superx: ['l9'] },
      }
    )
    expect(places(data)['itau~superx~bankos~c']).toEqual({ anywhere: false, departments: [] })
  })
})

describe('wording', () => {
  const bankName = (id: string) => ({ itau: 'Itaú', brou: 'BROU' })[id] ?? id
  const brandName = (id: string) => ({ superx: 'Super X', cafey: 'Café Y' })[id] ?? id
  const unsub = 'https://cambio-uruguay.com/api/bankos-alerts/unsubscribe?token=a'

  it('a change and a return have their own titles', () => {
    const changed = [
      { bankId: 'itau', brandIds: ['superx'], events: { superx: 'changed' as const } },
    ]
    expect(notificationFor(changed, ['itau'], bankName, brandName)).toEqual({
      title: 'Cambió un descuento con Itaú',
      body: 'Super X.',
    })
    const back = [
      {
        bankId: 'itau',
        brandIds: ['cafey', 'superx'],
        events: { cafey: 'back' as const, superx: 'back' as const },
      },
    ]
    expect(notificationFor(back, ['itau'], bankName, brandName)!.title).toBe(
      'Volvieron 2 descuentos con Itaú'
    )
  })

  it('a mix tags every line with what happened', () => {
    const news = [
      {
        bankId: 'itau',
        brandIds: ['cafey', 'superx'],
        events: { cafey: 'changed' as const, superx: 'new' as const },
      },
    ]
    expect(notificationFor(news, ['itau'], bankName, brandName)).toEqual({
      title: 'Novedades en 2 descuentos con Itaú',
      body: 'Café Y (cambió), Super X (nuevo).',
    })
    const groups = emailGroups(news, ['itau'], bankName, brandName, () => '15%')
    const mail = bankosAlertEmail(groups, unsub)!
    expect(mail.subject).toBe('Novedades en 2 descuentos con Itaú')
    expect(mail.text).toContain('Café Y (cambió): 15%')
    expect(mail.text).toContain('Super X (nuevo): 15%')
  })

  it('the email uses the moved offer text over the catalog description', () => {
    const news = newsForSubscriber(
      [move({ offerId: 'o', event: 'changed', text: '25% los martes' })],
      {
        cards: ['itau_credit'],
      }
    )
    const groups = emailGroups(news, ['itau'], bankName, brandName, () => 'texto viejo')
    expect(groups[0]!.items).toEqual([
      { brand: 'Super X', text: '25% los martes', event: 'changed' },
    ])
    const mail = bankosAlertEmail(groups, unsub)!
    expect(mail.subject).toBe('Cambió un descuento con Itaú')
    expect(mail.text).toContain('Cambiaron descuentos que ya estaban')
    expect(mail.text).not.toContain('(cambió)')
  })

  it('all new keeps the v1 wording exactly', () => {
    const news = newsForSubscriber([move({ offerId: 'o' })], { cards: ['itau_credit'] })
    expect(notificationFor(news, ['itau'], bankName, brandName)).toEqual({
      title: 'Nuevo descuento con Itaú',
      body: 'Super X.',
    })
  })
})
