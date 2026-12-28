import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error plain ESM module of the translation scripts
import { scriptText } from '../../scripts/i18n/lib/interface-text.mjs'
import type { LandPrice } from '../../utils/land'
import {
  LAND_SPREAD_SHOWN,
  landCardMarks,
  landCompareLine,
  landFactsLine,
  landFeatureLabels,
  landFullPlace,
  landGapText,
  landMapSummary,
  landPin,
  landPinLabel,
  landPlace,
  landPointPrice,
  landPriceNotes,
  landPriceText,
  landSeaText,
  landSoilText,
  landSurface,
  landUnitPrice,
  landFloodNote,
  landWarnings,
  landZonePin,
} from '../../utils/landText'
import { landCardOf, landComparison } from './helpers/landRows'

const price = (over: Partial<LandPrice> = {}): LandPrice => ({
  usd: 45_000,
  amount: 45_000,
  currency: 'USD',
  basis: 'total',
  from: false,
  ...over,
})

describe('the price of a land', () => {
  it.each([
    ['dollars', price(), 'US$ 45.000', ''],
    ['the cheapest of several', price({ from: true }), 'Desde US$ 45.000', ''],
    ['pesos', price({ currency: 'UYU', amount: 1_800_000 }), '$ 1.800.000', 'Unos US$ 45.000'],
    [
      'a hectare in dollars',
      price({ basis: 'per_hectare', amount: 4_500 }),
      'US$ 45.000',
      'El aviso pide US$ 4.500 por hectárea',
    ],
    [
      'a hectare in pesos, of several',
      price({ basis: 'per_hectare', amount: 180_000, currency: 'UYU', from: true }),
      'Desde US$ 45.000',
      'El aviso pide $ 180.000 por hectárea',
    ],
  ])('in %s', (_name, value, main, note) => {
    expect(landPriceText(value)).toEqual({ main, note })
  })

  it('says the unit price once, and none without a surface', () => {
    const farm = { kind: 'campo' as const, usdM2: 0.45 }
    const hectare = price({ basis: 'per_hectare', amount: 4_500 })
    expect(landPriceNotes({ ...farm, price: hectare }).unit).toBe('')
    expect(landPriceNotes({ ...farm, price: price() }).unit).toBe('US$ 4.500 por hectárea')
    expect(landPriceNotes({ ...farm, usdM2: null, price: price() })).toEqual({ note: '', unit: '' })
    // A lot is compared by its square metre, whatever unit the advert used.
    expect(landPriceNotes({ kind: 'terreno', usdM2: 0.45, price: hectare }).unit).toBe(
      'US$ 0,5 por m²'
    )
  })

  it.each([
    [9.94, 'US$ 9,9 por m²'],
    [10, 'US$ 10 por m²'],
    [1_234.5, 'US$ 1.235 por m²'],
  ])('of %d a square metre is %s', (value, text) => {
    expect(landUnitPrice(value, 'terreno')).toBe(text)
  })

  it.each([
    [999, 'US$ 999'],
    [1_000, 'US$ 1k'],
    [45_400, 'US$ 45k'],
    [999_499, 'US$ 999k'],
    [999_500, 'US$ 1M'],
    [1_250_000, 'US$ 1,25M'],
    [12_000_000, 'US$ 12M'],
  ])('of %d fits on a pin as %s', (usd, label) => {
    expect(landPinLabel(usd)).toBe(label)
    expect(landPinLabel(usd, true)).toBe(`+${label}`)
  })
})

describe('the surface', () => {
  it.each([
    [1, '1 m²'],
    [9_999, '9.999 m²'],
    [10_000, '1 ha'],
    [35_000, '3,5 ha'],
    [999_000, '99,9 ha'],
    [1_004_000, '100 ha'],
    [25_000_000, '2.500 ha'],
  ])('%d is %s', (m2, text) => {
    expect(landSurface(m2)).toBe(text)
  })

  it('is said to be missing instead of written as zero', () => {
    expect(landFactsLine(landCardOf({ area: null }))).toBe('Terreno · Superficie sin aclarar')
    expect(landFactsLine(landCardOf({ facts: { frontM: 12.5 } }))).toBe(
      'Terreno · 600 m² · 12,5 m de frente'
    )
    expect(landFactsLine(landCardOf({ facts: { frontM: 12, depthM: 50 } }))).toBe(
      'Terreno · 600 m² · 12 × 50 m'
    )
    expect(landFactsLine(landCardOf({ facts: { depthM: 50 } }))).toBe('Terreno · 600 m²')
  })
})

describe('where it is', () => {
  it.each([
    ['La Barra', 'Punta del Este', 'La Barra · Punta del Este'],
    ['Piriápolis', '', 'Piriápolis · Maldonado'],
    ['Maldonado', '', 'Maldonado'],
    ['', '', 'Maldonado'],
  ])('«%s» inside «%s»', (place, within, text) => {
    expect(landPlace({ place, within, department: 'Maldonado' })).toBe(text)
  })

  it('names the department once in a text that stands alone', () => {
    const at = (place: string, within: string) =>
      landFullPlace({ place, within, department: 'Maldonado' })
    expect(at('La Barra', 'Punta del Este')).toBe('La Barra, Punta del Este, Maldonado')
    expect(at('Maldonado', '')).toBe('Maldonado')
  })

  it('draws a pin with its whole price in the name and a tag only on an opportunity', () => {
    const point = {
      key: 'infocasas-1',
      lat: -34.9,
      lng: -54.9,
      usd: 45_400,
      from: false,
      kind: 'terreno' as const,
      m2: null,
      level: null,
      place: 'La Barra',
    }
    expect(landPin(point)).toMatchObject({
      label: 'US$ 45k',
      name: 'US$ 45.400 · Terreno · La Barra',
    })
    expect(landPin(point)).not.toHaveProperty('icon')
    // The cheapest of several: the pin has room for a «+», its name says it.
    const several = { ...point, from: true }
    expect(landPin(several)).toMatchObject({
      label: '+US$ 45k',
      name: 'Desde US$ 45.400 · Terreno · La Barra',
    })
    expect(landPointPrice(several)).toBe('Desde US$ 45.400')
    expect(landPointPrice(point)).toBe('US$ 45.400')
    expect(landPin({ ...point, level: 'solid' }).iconLabel).toBe('Oportunidad')
    const zone = { key: 'z', place: 'La Barra', department: '', lat: 0, lng: 0, opportunities: 0 }
    expect(landZonePin({ ...zone, count: 1_043, medianUsdM2: 45 }).label).toBe(
      'La Barra: 1.043 · US$ 45 por m²'
    )
    expect(landZonePin({ ...zone, count: 2, medianUsdM2: null }).label).toBe('La Barra: 2')
  })

  it.each([
    [0, 0, 0, 'Ningún aviso cumple todos los filtros.'],
    [1, 1, 0, 'El único aviso está en el mapa.'],
    [1, 0, 0, 'El único aviso no publica su punto: está en el grupo de su lugar.'],
    [1, 0, 1, 'No pudimos ubicar el único aviso.'],
    [1_200, 1_200, 0, 'Los 1.200 avisos están en el mapa.'],
    [64, 20, 0, 'De 64 avisos, 20 con su punto en el mapa y 44 en el grupo de su lugar.'],
    [
      64,
      20,
      1,
      'De 64 avisos, 20 con su punto en el mapa, 43 en el grupo de su lugar y 1 sin ubicar.',
    ],
    [5, 4, 1, 'De 5 avisos, 4 con su punto en el mapa y 1 sin ubicar.'],
  ])('of %d adverts, %d with a point and %d without a place', (total, located, unplaced, text) => {
    expect(landMapSummary(total, located, unplaced)).toBe(text)
  })
})

describe('against similar land', () => {
  it.each([
    [32, 'Pide 32 % menos que 14 parecidos'],
    [-18, 'Pide 18 % más que 14 parecidos'],
    [4.9, 'Pide lo mismo que 14 parecidos'],
    [-4.9, 'Pide lo mismo que 14 parecidos'],
    [5, 'Pide 5 % menos que 14 parecidos'],
  ])('a gap of %d reads «%s»', (gapPct, text) => {
    expect(landCompareLine({ compare: landComparison({ gapPct }) })).toBe(text)
  })

  it.each([
    [60, 'Pide 60 % menos que 14 parecidos'],
    [-150, 'Pide 150 % más que 14 parecidos'],
  ])('a gap of %d is left out of a list, and its page still says it', (gapPct, text) => {
    const compare = landComparison({ gapPct })
    expect(landCompareLine({ compare })).toBe('')
    expect(landGapText(compare)).toBe(text)
  })

  it('says nothing when they disagree among themselves or there are none', () => {
    const at = (spread: number) => landCompareLine({ compare: landComparison({ spread }) })
    expect(at(LAND_SPREAD_SHOWN)).not.toBe('')
    expect(at(LAND_SPREAD_SHOWN + 0.01)).toBe('')
    expect(landCompareLine({ compare: null })).toBe('')
  })
})

describe('what the card points out', () => {
  it('has nothing to say of a land that says nothing', () => {
    const card = landCardOf()
    expect(landCardMarks(card)).toEqual([])
    expect(landFeatureLabels(card)).toEqual([])
    expect(landSoilText(card)).toBe('')
  })

  it('says that a flood reading is of the middle of a zone when the advert gives no exact point', () => {
    const soil = { category: null, instrument: '', flood: 'media' as const, readAt: '' }
    const geo = { lat: -34.9, lng: -55, precision: 'approximate' as const }
    expect(landFloodNote(landCardOf({ soil, geo }))).toContain('en el punto que publica el aviso')
    expect(landFloodNote(landCardOf({ soil, geo: { ...geo, around: true } }))).toContain(
      'en el centro de esa zona'
    )
    expect(landFloodNote(landCardOf({ geo }))).toBe('')
  })

  it('puts the reasons first, then the cut, and every warning once', () => {
    const card = landCardOf({
      opportunity: { level: 'solid', reasons: ['price', 'growth'] },
      compare: landComparison(),
      cut: { fromUsd: 70_000, day: '2026-12-20', pct: 14.4 },
      conditions: ['possession', 'floodable'],
      soil: { category: null, instrument: '', flood: 'alta', readAt: '' },
      area: { m2: 600, check: 'conflict' },
      titlePlace: 'José Ignacio',
      building: true,
    })
    const marks = landCardMarks(card)
    expect(marks.map(({ id }) => id)).toEqual([
      'price',
      'growth',
      'cut',
      'possession',
      'floodable',
      'flood',
      'area',
      'place',
      'building',
    ])
    expect(marks[0]!.text).toBe('Pide 32 % menos que 14 parecidos')
    expect(marks[2]!.text).toBe('Bajó 14 %')
    expect(marks.every(({ note }) => Boolean(note))).toBe(true)
    // Another place's name is data: it stays out of the sentence.
    expect(JSON.stringify(landWarnings(card))).not.toContain('José Ignacio')
  })

  it('says who names its category, and the nearest band to the sea', () => {
    const soil = { category: 'rural' as const, instrument: 'Plan', flood: null, readAt: '' }
    expect(landSoilText(landCardOf({ soil, facts: { category: 'urbano' } }))).toBe(
      'Rural, según el plan de la intendencia'
    )
    const unknown = { ...soil, category: null }
    expect(landSoilText(landCardOf({ soil: unknown, facts: { category: 'urbano' } }))).toBe(
      'Urbano, según el aviso'
    )
    const sea = (band: 'front' | '200' | '500' | '1000') =>
      landSeaText(landCardOf({ facts: { sea: band } }))
    expect([sea('front'), sea('200'), sea('500'), sea('1000')]).toEqual([
      'Frente al mar',
      'Hasta 200 m del mar',
      'Hasta 500 m del mar',
      'Hasta 1 km del mar',
    ])
  })
})

describe('the translation of these sentences', () => {
  it('finds in the source every one that carries a figure', () => {
    const source = readFileSync(join(__dirname, '../../utils/landText.ts'), 'utf8')
    const inSource: Set<string> = scriptText(source)
    const compare = (gapPct: number) => landCompareLine({ compare: landComparison({ gapPct }) })
    const pesos = price({ basis: 'per_hectare', currency: 'UYU' })
    for (const text of [
      compare(32),
      compare(-32),
      compare(0),
      landMapSummary(64, 20, 0),
      landMapSummary(64, 20, 1),
      landMapSummary(64, 20, 44),
      landPriceText(price({ currency: 'UYU' })).note,
      landPriceText(price({ basis: 'per_hectare' })).note,
      landPriceText(pesos).note,
      landUnitPrice(45, 'terreno'),
      landUnitPrice(1, 'campo'),
      landCardMarks(landCardOf({ cut: { fromUsd: 70_000, day: '', pct: 14 } }))[0]!.text,
    ])
      expect(inSource, text).toContain(text.replace(/\d[\d.,]*/g, '2'))
  })
})
