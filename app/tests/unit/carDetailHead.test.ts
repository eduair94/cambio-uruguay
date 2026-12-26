import { describe, expect, it } from 'vitest'
import {
  CAR_VERDICT_LABELS,
  carKeyFacts,
  carSpecFacts,
  carVerdictSummary,
} from '../../utils/carDetailHead'
import type { CarInsight, CarInsightPosition } from '../../utils/carInsight'
import type { PublicCarListing } from '../../utils/carsPublic'

// La cabecera de la ficha de un auto: lo que la persona vino a ver en la primera pantalla.
// Clarity y GA4 (12/12/2026): en el celular se lee en promedio el 23 % de la página, así que lo que
// decide (año, km, combustible, caja, dónde, y si el precio está bien) tiene que estar arriba.

const car = (over: Partial<PublicCarListing> = {}): PublicCarListing =>
  ({
    key: 'ml-MLU1',
    brand: 'Toyota',
    model: 'Hilux',
    title: 'Toyota Hilux SRV',
    year: 2018,
    km: 198000,
    price: 39000,
    currency: 'USD',
    priceUsd: 39000,
    transmission: 'manual',
    fuel: 'diesel',
    fuelEconomy: null,
    body: null,
    size: null,
    doors: null,
    color: null,
    engine: null,
    trim: null,
    department: 'Colonia',
    neighborhood: 'Carmelo',
    sellerType: 'private',
    dealerName: null,
    ...over,
  }) as PublicCarListing

const position = (over: Partial<CarInsightPosition> = {}): CarInsightPosition => ({
  basis: 'year',
  yearFrom: 2018,
  yearTo: 2018,
  trim: null,
  n: 14,
  min: 15900,
  p25: 26400,
  median: 32700,
  p75: 40875,
  max: 47500,
  cheaperShare: 0.8,
  dearerShare: 0.2,
  gap: 0.19,
  verdict: 'alto',
  verdictBasis: 'median',
  ...over,
})

const insight = (over: Partial<CarInsight> = {}): CarInsight =>
  ({ position: position(), km: null, ...over }) as CarInsight

describe('carKeyFacts', () => {
  it('lists year, km, fuel, gearbox and place, in that order', () => {
    expect(carKeyFacts(car()).map(fact => fact.text)).toEqual([
      '2018',
      '198.000\u00A0km',
      'Diésel',
      'Manual',
      'Carmelo, Colonia',
    ])
  })

  it('leaves out what the advert does not say', () => {
    const facts = carKeyFacts(
      car({ km: null, fuel: null, transmission: null, department: null, neighborhood: null })
    )
    expect(facts.map(fact => fact.text)).toEqual(['2018'])
  })

  it('gives every fact an icon', () => {
    for (const fact of carKeyFacts(car())) expect(fact.icon).toMatch(/^mdi-/)
  })
})

describe('carSpecFacts', () => {
  it('names the seller by the dealer when there is one', () => {
    const facts = carSpecFacts(car({ sellerType: 'dealer', dealerName: 'Autos del Sur' }))
    expect(facts).toContainEqual({ label: 'Vende', value: 'Autos del Sur' })
  })

  it('keeps the ≈ of an estimate and says once what it means', () => {
    const facts = carSpecFacts(
      car({
        body: { type: 'pickup', basis: 'model' },
        fuelEconomy: { litersPer100Km: 8.6, basis: 'model', n: 6 },
      } as Partial<PublicCarListing>)
    )
    expect(facts.find(fact => fact.label === 'Carrocería')?.value).toMatch(/^≈ /)
    expect(facts.find(fact => fact.label === 'Consumo')?.value).toMatch(/^≈ /)
  })

  it('does not repeat the key facts', () => {
    const labels = carSpecFacts(car()).map(fact => fact.label)
    for (const label of ['Año', 'Kilómetros', 'Combustible', 'Caja', 'Ubicación'])
      expect(labels).not.toContain(label)
  })
})

describe('carVerdictSummary', () => {
  it('is null without a measured position', () => {
    expect(carVerdictSummary(insight({ position: null }), car())).toBeNull()
    expect(carVerdictSummary(null, car())).toBeNull()
  })

  it('says how far from the median of the comparables', () => {
    const summary = carVerdictSummary(insight(), car())
    expect(summary).toEqual({
      verdict: 'alto',
      label: CAR_VERDICT_LABELS.alto,
      text: 'Pide 19 % más que la mediana de 14 Hilux 2018 comparables.',
    })
  })

  it('measures against the km-corrected price when the verdict does', () => {
    const summary = carVerdictSummary(
      insight({
        position: position({ verdictBasis: 'km', gap: 0.19 }),
        km: { gap: 0.13 } as CarInsight['km'],
      }),
      car()
    )
    expect(summary?.text).toBe('Pide 13 % más que lo esperable para su año y sus kilómetros.')
  })

  it('says cheaper when it asks less, and in line when it is the median', () => {
    expect(
      carVerdictSummary(insight({ position: position({ gap: -0.08, verdict: 'bajo' }) }), car())
        ?.text
    ).toBe('Pide 8 % menos que la mediana de 14 Hilux 2018 comparables.')
    expect(
      carVerdictSummary(insight({ position: position({ gap: 0.004, verdict: 'justo' }) }), car())
        ?.text
    ).toBe('Pide lo mismo que la mediana de 14 Hilux 2018 comparables.')
  })

  it('habla en pasado de uno que ya no se ofrece', () => {
    const closed = { state: 'sold', since: '2026-12-20', days: 12, exact: true } as const
    expect(carVerdictSummary(insight(), { ...car(), closed })?.text).toBe(
      'Pedía 19 % más que la mediana de 14 Hilux 2018 comparables.'
    )
  })

  it('un 0 km se mide contra su versión, y sin año si la web no lo dice', () => {
    const fresh = car({ condition: 'new', km: 0, year: 2026, yearInferred: true, trim: 'SRV' })
    const summary = carVerdictSummary(
      insight({ position: position({ basis: 'version', trim: 'SRV' }) }),
      fresh
    )
    expect(summary?.text).toBe('Pide 19 % más que la mediana de 14 Hilux 0 km de su misma versión.')
    expect(carKeyFacts(fresh).map(fact => fact.value)).not.toContain('2026')
  })

  it('names the year range when the cohort spans years', () => {
    const summary = carVerdictSummary(
      insight({ position: position({ basis: 'years', yearFrom: 2017, yearTo: 2019 }) }),
      car()
    )
    expect(summary?.text).toContain('14 Hilux 2017–2019 comparables')
  })
})
