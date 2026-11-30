import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  CAR_APPRAISAL_MIN_PRICE_USD,
  carAppraisalComparables,
  carAppraisalQueryParams,
  carAppraisalSubject,
  carAppraisalVersionRow,
  normalizeCarAppraisalQuery,
} from '../../utils/carAppraisal'
import { buildCarInsight } from '../../utils/carInsight'
import type {
  PublicCarListing,
  PublicCarMarketRow,
  PublicCarMarketSnapshot,
} from '../../utils/carsPublic'
import { carValuationRowKey } from '../../utils/carsValuation'

const NOW = 2026

const row = (overrides: Partial<PublicCarMarketRow> = {}): PublicCarMarketRow => ({
  year: 2019,
  trim: null,
  engine: null,
  transmission: null,
  n: 40,
  sellers: 30,
  p25: 10_000,
  median: 11_000,
  p75: 12_000,
  kmMedian: 85_000,
  ...overrides,
})
const version = row({ trim: 'LTZ', engine: '1.4', transmission: 'automatica', n: 8 })
const market: PublicCarMarketSnapshot = {
  version: 1,
  slug: 'chevrolet-onix',
  brand: 'Chevrolet',
  model: 'Onix',
  brandSlug: 'chevrolet',
  modelSlug: 'onix',
  generatedAt: '2026-11-30T00:00:00.000Z',
  listings: 600,
  years: [row()],
  rows: [version, row({ trim: 'Joy', n: 3 })],
  guide: [],
  guideUpdatedAt: null,
}

const subject = (priceUsd = 11_500, km: number | null = 85_000) =>
  carAppraisalSubject(market, { year: 2019, km, fuel: null }, null, priceUsd)

let serial = 0
const peer = (overrides: Partial<PublicCarListing> = {}): PublicCarListing => {
  serial += 1
  return {
    ...subject(11_000),
    key: `ml-MLU${serial}`,
    title: `Chevrolet Onix ${serial}`,
    ...overrides,
  }
}

describe('lo que llega por la URL del tasador', () => {
  it('acota cada campo: un precio que no puede ser el de un auto no viaja', () => {
    expect(
      normalizeCarAppraisalQuery(
        {
          marca: 'chevrolet',
          modelo: 'Chevrolet-Onix',
          anio: '2019',
          km: '85.000',
          precio: 'US$ 11.500',
          version: 'LTZ|1.4|automatica',
          combustible: 'diesel',
        },
        NOW
      )
    ).toEqual({
      brand: 'chevrolet',
      model: 'chevrolet-onix',
      year: 2019,
      km: 85_000,
      priceUsd: 11_500,
      version: 'LTZ|1.4|automatica',
      fuel: 'diesel',
    })
    const bad = normalizeCarAppraisalQuery(
      {
        modelo: ['x'],
        anio: '2090',
        precio: String(CAR_APPRAISAL_MIN_PRICE_USD - 1),
        combustible: 'vapor',
      },
      NOW
    )
    expect(bad).toMatchObject({ model: '', year: null, priceUsd: null, fuel: null })
  })

  it('la URL lleva sólo lo completado, y vuelve a leerse igual', () => {
    const query = normalizeCarAppraisalQuery(
      { marca: 'chevrolet', modelo: 'chevrolet-onix', anio: '2019', precio: '11500' },
      NOW
    )
    const params = carAppraisalQueryParams(query)
    expect(params).toEqual({
      marca: 'chevrolet',
      modelo: 'chevrolet-onix',
      anio: '2019',
      precio: '11500',
    })
    expect(normalizeCarAppraisalQuery(params, NOW)).toEqual(query)
  })

  it('la versión sólo cuenta si ese año tiene cohorte propia', () => {
    expect(carAppraisalVersionRow(market, 2019, carValuationRowKey(version))).toBe(version)
    // «Joy» tiene 3 avisos: no alcanza para ser una cohorte.
    expect(carAppraisalVersionRow(market, 2019, 'Joy||')).toBeNull()
    expect(carAppraisalVersionRow(market, 2019, '')).toBeNull()
  })
})

describe('el aviso sintético', () => {
  it('lleva lo que la persona escribió y se compara como un auto limpio', () => {
    const car = carAppraisalSubject(
      market,
      { year: 2019, km: 85_000, fuel: 'nafta' },
      version,
      11_500
    )
    expect(car).toMatchObject({
      key: '',
      marketSlug: 'chevrolet-onix',
      brand: 'Chevrolet',
      model: 'Onix',
      year: 2019,
      km: 85_000,
      priceUsd: 11_500,
      currency: 'USD',
      currencyInferred: false,
      trim: 'LTZ',
      engine: '1.4',
      transmission: 'automatica',
      fuel: 'nafta',
      flags: [],
      risks: [],
    })
  })

  it('recibe el mismo veredicto que un aviso real: es el análisis de la ficha', () => {
    const peers = [9_000, 10_000, 10_500, 11_000, 11_500, 12_000, 13_000].map(priceUsd =>
      peer({ priceUsd, price: priceUsd })
    )
    const insight = (priceUsd: number) =>
      buildCarInsight({
        car: subject(priceUsd),
        peers,
        alternatives: [],
        market,
        report: null,
        advisor: null,
        fuel: null,
      })
    // La `key` vacía no saca a ningún par: los siete entran.
    expect(insight(11_000).position).toMatchObject({ basis: 'year', n: 7, verdict: 'justo' })
    expect(insight(13_500).position?.verdict).toBe('muy-alto')
    expect(insight(9_000).position?.verdict).toBe('muy-bajo')
    // Y las elecciones nunca son un aviso con riesgo declarado.
    const withRisk = buildCarInsight({
      car: subject(11_000),
      peers: [...peers, peer({ priceUsd: 6_000, flags: ['damaged'] })],
      alternatives: [],
      market,
      report: null,
      advisor: null,
      fuel: null,
    })
    expect(withRisk.picks.every(pick => pick.car.priceUsd >= 9_000)).toBe(true)
  })
})

describe('los avisos parecidos que se muestran', () => {
  it('primero el mismo año, después los km más cercanos; nunca un aviso con riesgo', () => {
    const peers = [
      peer({ year: 2018, km: 85_000 }),
      peer({ year: 2019, km: 140_000 }),
      peer({ year: 2019, km: 86_000 }),
      peer({ year: 2019, km: 84_000, flags: ['damaged'] }),
      peer({ year: 2019, km: 85_500, currencyInferred: true }),
      peer({ year: 2020, km: 95_000 }),
    ]
    const picked = carAppraisalComparables(peers, subject(), NOW)
    expect(picked.map(item => `${item.year}/${item.km}`)).toEqual([
      '2019/86000',
      '2019/140000',
      '2018/85000',
      '2020/95000',
    ])
  })

  it('la misma versión va antes dentro del año, y los km de relleno al final', () => {
    const car = { ...subject(), trim: 'LTZ' }
    const peers = [
      peer({ km: 85_000, trim: 'Joy' }),
      peer({ km: 120_000, trim: 'LTZ' }),
      peer({ km: 12_345, trim: 'LTZ' }),
    ]
    expect(carAppraisalComparables(peers, car, NOW).map(item => `${item.trim}/${item.km}`)).toEqual(
      ['LTZ/120000', 'LTZ/12345', 'Joy/85000']
    )
  })

  it('respeta el tope', () => {
    const peers = Array.from({ length: 20 }, () => peer())
    expect(carAppraisalComparables(peers, subject(), NOW, 8)).toHaveLength(8)
  })
})

describe('el endpoint', () => {
  // El análisis lee los pares con la proyección de la ficha; los comparables, con la del listado.
  // Si alguna deja de traer los campos de `carInsightClean`, todo aviso pasaría por limpio.
  it('lee sus comparables con la proyección que trae los campos de las guardas', () => {
    const endpoint = readFileSync(
      join(__dirname, '..', '..', 'server', 'api', 'cars', 'tasar.get.ts'),
      'utf8'
    )
    expect(endpoint).toMatch(/\.select\(carListingProjection\)/)
    const fields = readFileSync(join(__dirname, '..', '..', 'server', 'utils', 'cars.ts'), 'utf8')
    const list = fields.slice(
      fields.indexOf('const CAR_FIELDS'),
      fields.indexOf('carListingProjection')
    )
    for (const field of ['flags', 'risks', 'currencyInferred', 'priceUsd', 'title', 'km', 'trim'])
      expect(list, field).toMatch(new RegExp(`'${field}'`))
  })
})
