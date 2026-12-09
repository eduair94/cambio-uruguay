import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { carLeadPipeline, type CarLeadQuery } from '../../server/utils/carLeadQuery'
import { leadPipeline, type LeadQuery } from '../../server/utils/propertyLeadQuery'
import { WA_CHECK_COLLECTION, whatsappCell } from '../../server/utils/leadWhatsapp'

const propertyQuery = (over: Partial<LeadQuery> = {}): LeadQuery => ({
  q: null,
  operation: null,
  department: null,
  neighborhood: null,
  propertyType: null,
  bedrooms: null,
  priceMin: null,
  priceMax: null,
  currency: null,
  agency: null,
  sellerType: null,
  origin: null,
  days: null,
  whatsapp: null,
  sort: 'observedAt',
  order: -1,
  ...over,
})

const carQuery = (over: Partial<CarLeadQuery> = {}): CarLeadQuery => ({
  q: null,
  brand: null,
  model: null,
  yearMin: null,
  yearMax: null,
  kmMax: null,
  priceMin: null,
  priceMax: null,
  currency: null,
  fuel: null,
  bodyType: null,
  sellerType: null,
  agency: null,
  origin: null,
  department: null,
  days: null,
  whatsapp: null,
  sort: 'observedAt',
  order: -1,
  ...over,
})

type Stage = Record<string, any>
const isWaLookup = (stage: Stage) => stage.$lookup?.from === WA_CHECK_COLLECTION
const facetOf = (pipeline: Stage[]) => pipeline[pipeline.length - 1]!.$facet

describe.each([
  [
    'viviendas',
    (wa: LeadQuery['whatsapp']) => leadPipeline(propertyQuery({ whatsapp: wa }), 0, 25),
  ],
  ['autos', (wa: CarLeadQuery['whatsapp']) => carLeadPipeline(carQuery({ whatsapp: wa }), 0, 25)],
])('mesa de %s: cruce con phonewachecks', (_name, build) => {
  it('sin filtro cruza sólo la página: el lookup va después del $limit', () => {
    const pipeline = build(null) as Stage[]
    expect(pipeline.some(isWaLookup)).toBe(false)
    const rows = facetOf(pipeline).rows as Stage[]
    const limit = rows.findIndex(stage => '$limit' in stage)
    const lookup = rows.findIndex(isWaLookup)
    expect(limit).toBeGreaterThanOrEqual(0)
    expect(lookup).toBeGreaterThan(limit)
    expect(rows[rows.length - 1]!.$project).toMatchObject({ whatsapp: 1, whatsappCheckedAt: 1 })
  })

  it('con filtro cruza y filtra ANTES de paginar, así la página y el total cuentan lo mismo', () => {
    for (const [wa, value] of [
      ['yes', true],
      ['no', false],
      ['unknown', null],
    ] as const) {
      const pipeline = build(wa) as Stage[]
      const lookup = pipeline.findIndex(isWaLookup)
      expect(lookup).toBeGreaterThanOrEqual(0)
      expect(pipeline[lookup + 3]).toEqual({ $match: { whatsapp: value } })
      expect((facetOf(pipeline).rows as Stage[]).some(isWaLookup)).toBe(false)
    }
  })

  it('el lookup usa localField/foreignField (el Mongo del VPS no acepta pipeline junto con ellos)', () => {
    const lookup = (facetOf(build(null) as Stage[]).rows as Stage[]).find(isWaLookup)!
    expect(lookup.$lookup).toEqual({
      from: 'phonewachecks',
      localField: 'phone',
      foreignField: 'phone',
      as: 'wa',
    })
  })
})

describe('whatsappCell', () => {
  it('se lee en una planilla', () => {
    expect(whatsappCell(true)).toBe('si')
    expect(whatsappCell(false)).toBe('no')
    expect(whatsappCell(null)).toBe('sin verificar')
    expect(whatsappCell(undefined)).toBe('sin verificar')
  })
})

describe('paridad con el job del backend', () => {
  it('la colección es la misma que escribe currency-wa-check', () => {
    const backend = fs.readFileSync(
      path.resolve(__dirname, '../../../classes/wacheck/store.ts'),
      'utf8'
    )
    expect(backend).toContain(`WA_CHECK_COLLECTION = "${WA_CHECK_COLLECTION}"`)
  })
})
