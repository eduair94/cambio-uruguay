import { describe, expect, it } from 'vitest'
import { RentalListingModel } from '../../server/models/RentalListing'
import { buildRentalFilter, normalizeRentalQuery, rentalPublicStages } from '../../utils/rentals'
import { RENTAL_QUERY_INDEXES } from '../../scripts/rental-query-indexes.mjs'

/**
 * El filtro por inmobiliaria viajaba sólo dentro de `offers: { $elemMatch }`, y `offers` es un campo
 * que `rentalPublicStages` reescribe, así que el prefiltro lo descartaba y cada página de
 * inmobiliaria barría la colección entera (~91 mil documentos, COLLSCAN en el log de mongod del
 * 30/11/2026: la mitad de todos los barridos completos de `rentallistings`). Esos barridos echaban
 * del caché de WiredTiger lo que usaban los demás directorios y terminaban en `maxTimeMS` (Sentry
 * CAMBIO-URUGUAY-BACKEND-C) en equipar, autos y ventas.
 *
 * La condición sobre el arreglo CRUDO es necesaria, no suficiente: las ofertas públicas son un
 * subconjunto de las guardadas, así que nada que la etapa de después aceptaría queda afuera.
 */
describe('agency filter reaches the index before offers are derived', () => {
  const query = normalizeRentalQuery({ agency: 'infocasas:10' })
  const { filter } = buildRentalFilter(query, 10, 40)

  it('carries a raw offers.agency.key condition next to the $elemMatch', () => {
    expect(filter['offers.agency.key']).toBe('infocasas:10')
    expect(filter.offers).toMatchObject({ $elemMatch: { 'agency.key': 'infocasas:10' } })
  })

  it('puts it in the first $match, where an index can serve it', () => {
    const [first] = rentalPublicStages(filter, 10) as Array<{ $match?: Record<string, unknown> }>
    expect(first?.$match?.['offers.agency.key']).toBe('infocasas:10')
  })

  it('a directory without an agency does not gain the condition', () => {
    const plain = buildRentalFilter(normalizeRentalQuery({}), 10, 40).filter
    expect(plain).not.toHaveProperty(['offers.agency.key'])
  })

  it('rentallistings declares the index that serves it', () => {
    const keys = RentalListingModel.schema.indexes().map(([key]) => JSON.stringify(key))
    expect(keys).toContain(JSON.stringify({ 'offers.agency.key': 1 }))
  })

  // The directory runs under RENTAL_COLLATION ('es'): a simple-collation index cannot bound a string
  // predicate there, so after #506 the planner still chose COLLSCAN (mongod log, 01/12/2026 01:09).
  it('the es-collation twin is in the explicit index migration', () => {
    const twin = (RENTAL_QUERY_INDEXES as Array<Record<string, any>>).find(
      index => index.name === 'rental_agency_es_v1'
    )
    expect(twin).toMatchObject({
      key: { 'offers.agency.key': 1 },
      unique: false,
      collation: { locale: 'es', strength: 1 },
    })
  })
})
