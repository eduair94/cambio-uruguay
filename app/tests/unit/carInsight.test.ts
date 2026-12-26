import { describe, expect, it } from 'vitest'
import {
  buildCarInsight,
  carInsightVerdict,
  carNewPatente,
  carValueForecast,
  carYearWindow,
  cheaperThanText,
  type CarInsightInput,
} from '../../utils/carInsight'
import type {
  PublicCarAdvisorSnapshot,
  PublicCarListing,
  PublicCarMarketRow,
  PublicCarMarketSnapshot,
  PublicCarReportSnapshot,
} from '../../utils/carsPublic'

let serial = 0
function listing(overrides: Partial<PublicCarListing> = {}): PublicCarListing {
  serial += 1
  const price = overrides.priceUsd ?? overrides.price ?? 18_000
  return {
    key: `ml-MLU${serial}`,
    source: 'mercadolibre',
    sourceName: 'Mercado Libre',
    brand: 'Volkswagen',
    brandSlug: 'volkswagen',
    model: 'Saveiro',
    modelSlug: 'saveiro',
    marketSlug: 'volkswagen-saveiro',
    title: `Saveiro ${serial}`,
    year: 2024,
    km: 40_000,
    price,
    listedPrice: null,
    currency: 'USD',
    priceUsd: price,
    priceConverted: false,
    currencyInferred: false,
    transmission: 'manual',
    fuel: 'nafta',
    fuelEconomy: null,
    body: { type: 'pickup', basis: 'model' },
    doors: null,
    color: null,
    engine: null,
    trim: null,
    department: 'Montevideo',
    neighborhood: null,
    sellerType: 'private',
    dealerName: null,
    picture: null,
    pictureCount: null,
    pictures: [],
    permalink: 'https://articulo.mercadolibre.com.uy/MLU-1',
    firstSeen: '2026-09-30T00:00:00.000Z',
    lastSeen: '2026-10-02T00:00:00.000Z',
    priceDrop: null,
    flags: [],
    risks: [],
    opportunity: null,
    reference: null,
    specs: null,
    ...overrides,
  }
}

function row(year: number, median: number, n = 10, kmMedian = 40_000): PublicCarMarketRow {
  return {
    year,
    trim: null,
    engine: null,
    transmission: null,
    n,
    sellers: n,
    p25: median * 0.95,
    median,
    p75: median * 1.05,
    kmMedian,
  }
}

const market: PublicCarMarketSnapshot = {
  version: 1,
  slug: 'volkswagen-saveiro',
  brand: 'Volkswagen',
  model: 'Saveiro',
  brandSlug: 'volkswagen',
  modelSlug: 'saveiro',
  generatedAt: '2026-10-02T00:00:00.000Z',
  listings: 400,
  years: [row(2025, 20_000), row(2024, 18_000), row(2023, 16_000), row(2022, 14_500)],
  rows: [],
  guide: [],
  guideUpdatedAt: null,
}

const report = {
  version: 1,
  generatedAt: '2026-10-02T00:00:00.000Z',
  usdUyu: 40,
  data: {
    valuation: {
      km: { value: 0.03, cohorts: 100, p25: 0.02, p75: 0.04 },
      automatic: { value: null, cohorts: 0, p25: null, p75: null },
      automaticWithTrim: { value: null, cohorts: 0, p25: null, p75: null },
      diesel: { value: null, cohorts: 0, p25: null, p75: null },
      endings: [],
    },
    depreciation: [
      {
        marketSlug: 'volkswagen-saveiro',
        brand: 'Volkswagen',
        model: 'Saveiro',
        annualDrop: 0.08,
        points: [
          { year: 2023, adverts: 20, medianUsd: 16_000 },
          { year: 2024, adverts: 20, medianUsd: 18_000 },
        ],
      },
    ],
    negotiation: {
      windowDays: 30,
      changed: 400,
      cut: 300,
      raised: 100,
      medianCut: 0.045,
      shareOfMarket: 0.1,
    },
    sellerGaps: {
      median: 0.05,
      models: [
        {
          marketSlug: 'volkswagen-saveiro',
          brand: 'Volkswagen',
          model: 'Saveiro',
          dealerMedian: 19_000,
          privateMedian: 18_000,
          gap: 0.06,
          cohorts: 4,
        },
      ],
    },
  },
} as unknown as PublicCarReportSnapshot

const advisor: PublicCarAdvisorSnapshot = {
  version: 1,
  generatedAt: '2026-10-02T00:00:00.000Z',
  usdUyu: 40,
  data: {
    typicalDrop: 0.07,
    partsBaseline: [],
    models: [
      {
        marketSlug: 'volkswagen-saveiro',
        brand: 'Volkswagen',
        model: 'Saveiro',
        brandSlug: 'volkswagen',
        modelSlug: 'saveiro',
        adverts: 400,
        sellers: 300,
        body: 'pickup',
        bodyShare: 1,
        specsN: 50,
        seats: 2,
        trunkL: null,
        lengthMm: null,
        powerHp: null,
        fourByFour: null,
        abs: { share: 1, n: 40 },
        airbags: { share: 1, n: 40 },
        esc: { share: 0.5, n: 4 },
        isofix: null,
        annualDrop: 0.08,
        dealerShare: 0.5,
        declaredRiskShare: 0.05,
        variants: [
          {
            fuel: 'nafta',
            transmission: 'manual',
            adverts: 300,
            litersPer100Km: 8,
            consumptionDeclaredShare: 0.1,
            years: [],
          },
        ],
        parts: {
          readAt: '2026-09-30T00:00:00.000Z',
          index: 0.9,
          offers: 120,
          parts: [
            { key: 'pastillas', median: 1_200, offers: 30 },
            { key: 'filtro_aceite', median: 400, offers: 30 },
            { key: 'amortiguador', median: 3_000, offers: 30 },
          ],
        },
      },
    ],
  },
}

const fuel = { super95: 80, gasoil50s: 70, asOf: '2026-10-01' }

function cohort(prices: number[], overrides: Partial<PublicCarListing> = {}): PublicCarListing[] {
  return prices.map(priceUsd => listing({ priceUsd, price: priceUsd, ...overrides }))
}

function input(overrides: Partial<CarInsightInput> = {}): CarInsightInput {
  return {
    car: listing({ priceUsd: 17_500, price: 17_500, km: 38_000 }),
    peers: cohort([17_000, 17_500, 18_000, 18_500, 19_000, 19_500]),
    alternatives: [],
    market,
    report,
    advisor,
    fuel,
    ...overrides,
  }
}

describe('carInsightVerdict', () => {
  it('maps the gap against the median to five bands', () => {
    expect(carInsightVerdict(-0.2)).toBe('muy-bajo')
    expect(carInsightVerdict(-0.15)).toBe('muy-bajo')
    expect(carInsightVerdict(-0.08)).toBe('bajo')
    expect(carInsightVerdict(0)).toBe('justo')
    expect(carInsightVerdict(0.05)).toBe('justo')
    expect(carInsightVerdict(0.1)).toBe('alto')
    expect(carInsightVerdict(0.3)).toBe('muy-alto')
  })
})

describe('buildCarInsight — position', () => {
  it('places the advert inside its own year and says how many ask less', () => {
    const insight = buildCarInsight(input())
    expect(insight.position).not.toBeNull()
    const position = insight.position!
    expect(position.basis).toBe('year')
    expect(position.n).toBe(6)
    expect(position.min).toBe(17_000)
    expect(position.max).toBe(19_500)
    expect(position.median).toBe(18_250)
    // Only 17.000 asks less than 17.500; the tie does not count as cheaper, nor as dearer.
    expect(position.cheaperShare).toBeCloseTo(1 / 6)
    expect(position.dearerShare).toBeCloseTo(4 / 6)
    expect(position.gap).toBeCloseTo(17_500 / 18_250 - 1)
    expect(position.verdict).toBe('justo')
  })

  it('un empate no cuenta como más caro: el mismo precio de lista no es «el más barato»', () => {
    const text = (own: number, peers: number[]) =>
      cheaperThanText(
        buildCarInsight(
          input({ car: listing({ priceUsd: own, price: own }), peers: cohort(peers) })
        ).position!
      )
    expect(text(18_000, [18_000, 18_000, 18_000, 18_000, 18_000])).toBe(
      'ninguno: todos piden lo mismo'
    )
    expect(text(17_000, [18_000, 18_000, 18_500, 19_000, 19_000])).toBe('todos los comparables')
    expect(text(18_000, [18_000, 18_000, 18_000, 19_000, 19_000])).toBe('4 de cada 10')
    expect(text(19_000, [18_000, 18_000, 18_000, 18_500, 19_000])).toBe('casi ninguno')
  })

  it('uses the version cohort when it has five clean peers', () => {
    const car = listing({ priceUsd: 21_000, price: 21_000, trim: 'Extreme' })
    const peers = [
      ...cohort([20_000, 20_500, 21_500, 22_000, 22_500], { trim: 'Extreme' }),
      ...cohort([15_000, 15_500, 16_000]),
    ]
    const insight = buildCarInsight(input({ car, peers }))
    expect(insight.position?.basis).toBe('version')
    expect(insight.position?.trim).toBe('Extreme')
    expect(insight.position?.n).toBe(5)
  })

  it('widens to year ±1 when the year alone has fewer than five', () => {
    const peers = [
      ...cohort([17_000, 18_000]),
      ...cohort([16_000, 16_500], { year: 2023 }),
      ...cohort([19_500], { year: 2025 }),
    ]
    const insight = buildCarInsight(input({ peers }))
    expect(insight.position?.basis).toBe('years')
    expect(insight.position?.n).toBe(5)
  })

  it('gives no verdict below five comparables', () => {
    const insight = buildCarInsight(input({ peers: cohort([17_000, 18_000, 19_000]) }))
    expect(insight.position).toBeNull()
  })

  it('compares against clean adverts only and never against itself', () => {
    const car = listing({ priceUsd: 17_500, price: 17_500 })
    const peers = [
      car,
      ...cohort([17_000, 18_000, 18_500, 19_000]),
      listing({ priceUsd: 9_000, price: 9_000, flags: ['damaged'] }),
      listing({ priceUsd: 9_500, price: 9_500, currencyInferred: true }),
    ]
    expect(buildCarInsight(input({ car, peers })).position).toBeNull()
    const more = [...peers, listing({ priceUsd: 18_200, price: 18_200 })]
    const insight = buildCarInsight(input({ car, peers: more }))
    expect(insight.position?.n).toBe(5)
    expect(insight.position?.min).toBe(17_000)
  })

  it('compares in dollars even when the advert is in pesos', () => {
    const car = listing({ price: 700_000, currency: 'UYU', priceUsd: 17_500, priceConverted: true })
    expect(buildCarInsight(input({ car })).position?.cheaperShare).toBeCloseTo(1 / 6)
  })
})

describe('buildCarInsight — the verdict looks at the kilometres', () => {
  // 100.000 km más que la mediana de su año (40.000): a 3 % cada 10.000 km la corrección se topea
  // en −25 %, así que lo esperable por ese auto son 13.500 y no los 18.000 del año.
  const worn = () => listing({ priceUsd: 14_000, price: 14_000, km: 140_000 })

  it('does not call cheap a car that asks what the market asks for its kilometres', () => {
    const insight = buildCarInsight(input({ car: worn() }))
    const position = insight.position!
    // Contra la mediana pelada pide 23 % menos; para sus km, 4 % más.
    expect(position.gap).toBeCloseTo(14_000 / 18_250 - 1)
    expect(carInsightVerdict(position.gap)).toBe('muy-bajo')
    expect(insight.km!.expected).toBe(13_500)
    expect(position.verdict).toBe('justo')
    expect(position.verdictBasis).toBe('km')
    // La etiqueta y el párrafo «Corregido por kilómetros» salen del mismo número.
    expect(position.verdict).toBe(carInsightVerdict(insight.km!.gap))
  })

  it('does not call fair a low-km car that asks the year median', () => {
    // 5.000 km en un año cuya mediana es 40.000: lo esperable sube a 18.000 × 0,97^-3,5.
    const car = listing({ priceUsd: 16_500, price: 16_500, km: 5_000 })
    const insight = buildCarInsight(input({ car }))
    expect(carInsightVerdict(insight.position!.gap)).toBe('bajo')
    expect(insight.position!.verdict).toBe('muy-bajo')
    expect(insight.position!.verdictBasis).toBe('km')
  })

  it('falls back to the plain median when the kilometres are unknown or not credible', () => {
    const unknown = buildCarInsight(input({ car: listing({ priceUsd: 14_000, km: null }) }))
    expect(unknown.position!.verdictBasis).toBe('median')
    expect(unknown.position!.verdict).toBe('muy-bajo')

    const now = new Date('2026-10-03T00:00:00.000Z')
    const filler = listing({ year: 2015, km: 12_345, priceUsd: 17_500, price: 17_500 })
    const peers = cohort([17_000, 17_500, 18_000, 18_500, 19_000, 19_500], { year: 2015 })
    const doubtful = buildCarInsight(input({ car: filler, peers, now }))
    expect(doubtful.position!.verdictBasis).toBe('median')
  })

  it('falls back to the plain median without a market snapshot or a km coefficient', () => {
    expect(buildCarInsight(input({ car: worn(), market: null })).position!.verdictBasis).toBe(
      'median'
    )
    expect(buildCarInsight(input({ car: worn(), report: null })).position!.verdictBasis).toBe(
      'median'
    )
  })

  it('never judges a version against the km of the whole year', () => {
    // La posición es de la versión Extreme; el mercado sólo tiene la fila del año entero. Usar su
    // precio esperable compararía un tope de gama contra todas las versiones.
    const car = listing({ priceUsd: 21_000, price: 21_000, trim: 'Extreme', km: 140_000 })
    const peers = cohort([20_000, 20_500, 21_500, 22_000, 22_500], { trim: 'Extreme' })
    const insight = buildCarInsight(input({ car, peers }))
    expect(insight.position!.basis).toBe('version')
    expect(insight.km!.basis).toBe('year')
    expect(insight.position!.verdictBasis).toBe('median')
    expect(insight.position!.verdict).toBe(carInsightVerdict(insight.position!.gap))
  })

  it('uses the km of the version when the market has that version', () => {
    const car = listing({ priceUsd: 16_000, price: 16_000, trim: 'Extreme', km: 140_000 })
    const peers = cohort([20_000, 20_500, 21_500, 22_000, 22_500], { trim: 'Extreme' })
    const version: PublicCarMarketRow = {
      ...row(2024, 21_500, 6),
      trim: 'Extreme',
      engine: null,
      transmission: 'manual',
    }
    const insight = buildCarInsight(input({ car, peers, market: { ...market, rows: [version] } }))
    expect(insight.km!.basis).toBe('version')
    expect(insight.position!.verdictBasis).toBe('km')
    // 21.500 × 0,75 = 16.125: pide casi exacto lo esperable, aunque sea 26 % menos que sus pares.
    expect(insight.position!.verdict).toBe('justo')
  })

  it('looks at the kilometres through the neighbouring years when the year has no cohort', () => {
    // Un 2021 con cinco pares: el mercado no tiene fila de 2021, pero sí de 2022.
    const car = listing({ year: 2021, priceUsd: 13_500, price: 13_500, km: 40_000 })
    const peers = cohort([13_000, 13_500, 14_000, 14_500, 15_000], { year: 2021 })
    const insight = buildCarInsight(input({ car, peers }))
    expect(insight.position!.basis).toBe('year')
    expect(insight.km!.basis).toBe('years')
    expect(insight.position!.verdictBasis).toBe('km')
  })
})

describe('buildCarInsight — km and picks', () => {
  it('corrects the expected price by kilometres with the tasador', () => {
    const insight = buildCarInsight(input())
    expect(insight.km).not.toBeNull()
    // 2.000 km under the 40.000 median: a hair above the year median.
    expect(insight.km!.expected).toBeGreaterThan(18_000)
    expect(insight.km!.perTenThousandUsd).toBe(540)
  })

  it('has no km correction when the advert has no km', () => {
    const insight = buildCarInsight(input({ car: listing({ km: null, priceUsd: 17_500 }) }))
    expect(insight.km).toBeNull()
    expect(insight.kmValue).toBeNull()
  })

  it('does not correct by km nor rank the advert when its own odometer is a placeholder', () => {
    const now = new Date('2026-10-03T00:00:00.000Z')
    const car = listing({ year: 2015, km: 12_345, priceUsd: 17_500, price: 17_500 })
    const insight = buildCarInsight(input({ car, now }))
    expect(insight.km).toBeNull()
    expect(insight.kmValue).toBeNull()
    expect(insight.kmDoubtful).toBe(true)
    expect(buildCarInsight(input()).kmDoubtful).toBe(false)
  })

  it('builds the other-models table from the whole band when it is given', () => {
    const band = Array.from({ length: 9 }, (_, index) => ({
      key: `b${index}`,
      marketSlug: 'fiat-strada',
      brand: 'Fiat',
      model: 'Strada',
      year: 2020 + (index % 3),
      km: 50_000,
      priceUsd: 17_000,
      title: 'Strada',
      flags: [],
      risks: [],
      currencyInferred: false,
    }))
    const insight = buildCarInsight(input({ alternatives: [], band }))
    expect(insight.alternatives[0]).toMatchObject({ marketSlug: 'fiat-strada', adverts: 9 })
    expect(insight.band).not.toBeNull()
  })

  it('picks the cheapest of the same year, skipping risky and inferred adverts', () => {
    const cheapRisky = listing({ priceUsd: 12_000, price: 12_000, risks: [{} as never] })
    const inferred = listing({ priceUsd: 12_500, price: 12_500, currencyInferred: true })
    const clean = listing({ priceUsd: 16_800, price: 16_800 })
    const insight = buildCarInsight(
      input({ peers: [cheapRisky, inferred, clean, ...cohort([18_000, 18_500, 19_000, 19_500])] })
    )
    const pick = insight.picks.find(item => item.kind === 'cheapest-same')
    expect(pick?.car.key).toBe(clean.key)
  })

  it('finds the best price for its year and kilometres', () => {
    // 2023 at 15.000 with 30.000 km is well under its year median of 16.000.
    const bargain = listing({ year: 2023, priceUsd: 15_000, price: 15_000, km: 30_000 })
    const insight = buildCarInsight(input({ peers: [...input().peers, bargain] }))
    const pick = insight.picks.find(item => item.kind === 'best-km-value')
    expect(pick?.car.key).toBe(bargain.key)
    expect(insight.kmValue?.of).toBe(8)
    expect(insight.kmValue!.rank).toBeGreaterThan(1)
  })

  it('finds the lowest km and the newest for the same money', () => {
    const lowKm = listing({ priceUsd: 18_000, price: 18_000, km: 9_000 })
    const tooExpensive = listing({ priceUsd: 25_000, price: 25_000, km: 1_000, year: 2025 })
    const newer = listing({ priceUsd: 18_300, price: 18_300, km: 30_000, year: 2025 })
    const insight = buildCarInsight(
      input({ peers: [...input().peers, lowKm, tooExpensive, newer] })
    )
    const keys = insight.picks.map(item => item.car.key)
    // 9.000 km at the year median is also the best price for its kilometres, so it may surface under
    // that card; what matters is that both cars are offered and the expensive one never is.
    expect(keys).toContain(lowKm.key)
    expect(keys).toContain(newer.key)
    expect(keys).not.toContain(tooExpensive.key)
  })

  it('offers the lowest km for the money under its own card when nothing else claims it', () => {
    const lowKm = listing({ priceUsd: 18_300, price: 18_300, km: 20_000 })
    const insight = buildCarInsight(
      input({
        peers: [...input().peers, lowKm],
        report: {
          ...report,
          data: {
            ...report.data,
            valuation: {
              ...report.data.valuation,
              km: { value: null, cohorts: 0, p25: null, p75: null },
            },
          },
        } as PublicCarReportSnapshot,
      })
    )
    expect(insight.picks.find(item => item.kind === 'lowest-km-for-price')?.car.key).toBe(lowKm.key)
  })

  it('treats a title that declares debt or a crash as not clean, unless it denies it', () => {
    const debt = listing({
      priceUsd: 15_000,
      price: 15_000,
      title: 'Saveiro 2024 deuda de patente',
    })
    const denied = listing({ priceUsd: 16_000, price: 16_000, title: 'Saveiro 2024 sin deuda' })
    const insight = buildCarInsight(input({ peers: [...input().peers, debt, denied] }))
    expect(insight.picks.find(item => item.kind === 'cheapest-same')?.car.key).toBe(denied.key)
    expect(insight.picks.map(item => item.car.key)).not.toContain(debt.key)
  })

  it('does not pick lowest km from a placeholder or an implausible odometer', () => {
    const now = new Date('2026-10-03T00:00:00.000Z')
    const placeholder = listing({ priceUsd: 17_000, price: 17_000, km: 12_345, year: 2018 })
    const implausible = listing({ priceUsd: 17_000, price: 17_000, km: 2_000, year: 2015 })
    const real = listing({ priceUsd: 17_000, price: 17_000, km: 20_000 })
    const insight = buildCarInsight(
      input({ now, peers: [...input().peers, placeholder, implausible, real] })
    )
    const keys = insight.picks
      .filter(item => item.kind === 'lowest-km-for-price' || item.kind === 'best-km-value')
      .map(item => item.car.key)
    expect(keys).not.toContain(placeholder.key)
    expect(keys).not.toContain(implausible.key)
  })

  it('never shows the same advert twice', () => {
    const insight = buildCarInsight(input())
    const keys = insight.picks.map(item => item.car.key)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('groups other models in the same money and picks the newest of them', () => {
    const strada = (year: number, priceUsd: number, km: number) =>
      listing({
        marketSlug: 'fiat-strada',
        brand: 'Fiat',
        model: 'Strada',
        year,
        priceUsd,
        price: priceUsd,
        km,
      })
    const alternatives = [
      strada(2025, 17_000, 10_000),
      strada(2024, 17_200, 30_000),
      strada(2023, 16_500, 50_000),
      listing({ marketSlug: 'volkswagen-saveiro', priceUsd: 17_000, price: 17_000 }),
      listing({ marketSlug: 'renault-oroch', brand: 'Renault', model: 'Oroch', year: 2022 }),
    ]
    const insight = buildCarInsight(input({ alternatives }))
    expect(insight.alternatives.map(item => item.marketSlug)).toEqual(['fiat-strada'])
    expect(insight.alternatives[0]).toMatchObject({ adverts: 3, medianYear: 2024 })
    expect(insight.picks.find(item => item.kind === 'other-newest')?.car.model).toBe('Strada')
  })
})

describe('buildCarInsight — owning it', () => {
  it('uses the model depreciation and projects one year', () => {
    const insight = buildCarInsight(input())
    expect(insight.depreciation).toMatchObject({ annualDrop: 0.08, fromMarket: false })
    expect(insight.depreciation!.inOneYearUsd).toBe(16_100)
  })

  it('falls back to the market drop and says so', () => {
    const car = listing({ marketSlug: 'fiat-uno', priceUsd: 5_000, price: 5_000 })
    const insight = buildCarInsight(input({ car, peers: [], market: null }))
    expect(insight.depreciation).toMatchObject({ annualDrop: 0.07, fromMarket: true })
  })

  it('costs the advert with its own consumption when it declares one', () => {
    const car = listing({
      priceUsd: 17_500,
      price: 17_500,
      fuelEconomy: {
        litersPer100Km: 10,
        city: null,
        highway: null,
        combined: null,
        basis: 'advert',
        sellers: null,
      } as never,
    })
    const insight = buildCarInsight(input({ car }))
    expect(insight.costs?.consumption).toBe(10)
    // 10 L/100 km × 12.000 km × $ 80
    expect(insight.costs?.fuelUyu).toBe(96_000)
    expect(insight.costs?.kmYear).toBe(12_000)
  })

  it('has no costs without fuel prices', () => {
    expect(buildCarInsight(input({ fuel: null })).costs).toBeNull()
  })

  it('carries parts, safety, negotiation and the dealer gap of the model', () => {
    const insight = buildCarInsight(input())
    expect(insight.parts?.parts).toHaveLength(3)
    // ESC with only 4 sheets is not enough to say anything.
    expect(insight.safety.esc).toBeNull()
    expect(insight.safety.abs).toEqual({ share: 1, n: 40 })
    expect(insight.negotiation).toMatchObject({ medianCut: 0.045, cutShare: 0.75 })
    expect(insight.sellerGap?.gap).toBe(0.06)
  })
})

describe('un 0 km', () => {
  const fresh = (over: Partial<PublicCarListing> = {}) =>
    listing({ condition: 'new', km: 0, year: 2026, trim: 'Extreme', ...over })
  const freshCohort = (prices: number[], over: Partial<PublicCarListing> = {}) =>
    prices.map(priceUsd => fresh({ priceUsd, price: priceUsd, ...over }))
  const car = fresh({ priceUsd: 25_000, price: 25_000 })

  it('sólo tiene veredicto contra su misma versión, sin mirar el año', () => {
    const same = freshCohort([26_000, 26_500, 27_000, 27_500, 28_000], { year: 2027 })
    const position = buildCarInsight(input({ car, peers: same })).position
    expect(position).toMatchObject({ basis: 'version', trim: 'Extreme', n: 5, median: 27_000 })
    // Contra otras versiones el más simple saldría siempre «por debajo del mercado».
    const others = freshCohort([30_000, 31_000, 32_000, 33_000, 34_000, 35_000], { trim: 'Tope' })
    expect(buildCarInsight(input({ car, peers: others })).position).toBeNull()
  })

  it('no lleva nada de lo que mide un usado', () => {
    const insight = buildCarInsight(
      input({
        car,
        peers: freshCohort([24_000, 26_000, 27_000]),
        alternatives: [listing({ marketSlug: 'fiat-strada', model: 'Strada', year: 2026 })],
      })
    )
    expect(insight).toMatchObject({
      km: null,
      kmValue: null,
      kmDoubtful: false,
      negotiation: null,
      sellerGap: null,
      supply: { listings: 3, sameYear: null },
      safety: { abs: null, airbags: null, esc: null },
    })
    expect(insight.picks.map(item => item.kind)).toEqual(['cheapest-same'])
  })

  it('la patente es la de un 0 km, y los repuestos y la depreciación son los del modelo', () => {
    const insight = buildCarInsight(input({ car, peers: [] }))
    expect(insight.costs?.patente).toEqual(carNewPatente(25_000, false))
    expect(insight.costs?.patente.basis).toBe('new')
    expect(insight.parts?.parts).toHaveLength(3)
    expect(insight.depreciation?.annualDrop).toBe(0.08)
  })
})

describe('lo que dibuja la ficha', () => {
  it('la proyección parte del precio de hoy y cae siempre al mismo ritmo', () => {
    expect(carValueForecast(10_000, 0.1, 3)).toEqual([10_000, 9_000, 8_100, 7_290])
    expect(carValueForecast(10_000, 0.1)).toHaveLength(6)
  })

  it('el gráfico por año siempre incluye el del auto, si tiene precio medido', () => {
    const points = Array.from({ length: 12 }, (_, index) => ({ year: 2013 + index }))
    const years = (year: number) => carYearWindow(points, year).map(point => point.year)
    expect([years(2022)[0], years(2022).at(-1)]).toEqual([2017, 2024])
    expect([years(2015)[0], years(2015).at(-1)]).toEqual([2013, 2020])
    expect([years(2013)[0], years(2013).at(-1)]).toEqual([2013, 2020])
    // Sin precio medido para su año no hay nada que resaltar: los últimos.
    expect(years(2005)[0]).toBe(2017)
    expect(carYearWindow(points.slice(0, 3), 2014)).toHaveLength(3)
  })
})
