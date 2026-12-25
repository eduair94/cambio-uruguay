import { CarCatalogModel } from '../../models/CarCatalog'
import {
  carListingProjection,
  loadCarCatalogMeta,
  loadCarOpportunities,
  publicCarRow,
} from '../../utils/cars'
import { connectDb } from '../../utils/db'
import { withDirectoryTotals, withFacebookComparables } from '../../utils/listingComparables'
import { carComparablesGroup, carGroupDirectory } from '../../../utils/carComparables'
import { carKeyValid, carsMatch, normalizeCarsQuery } from '../../../utils/cars'
import type { ComparablesResponse } from '../../../utils/listingComparables'

/**
 * Los autos iguales contra los que se midió una oportunidad (`?aviso=<key>`): la muestra que ya
 * guarda `caropportunitysnapshots`, con la foto y el precio del catálogo de los que siguen publicados.
 */
export default defineEventHandler(async (event): Promise<ComparablesResponse> => {
  const key = String(getQuery(event).aviso ?? '')
  const notFound = () => createError({ statusCode: 404, statusMessage: 'Aviso no encontrado' })
  if (!carKeyValid(key)) throw notFound()
  setResponseHeader(event, 'x-robots-tag', 'noindex')
  let response: ComparablesResponse | null = null
  try {
    await connectDb()
    const item = (await loadCarOpportunities())?.items.find(entry => entry.subject.key === key)
    if (item) {
      const rows = await CarCatalogModel.find({
        key: { $in: item.comparables.map(peer => peer.key) },
      })
        .select(carListingProjection)
        .maxTimeMS(5_000)
        .lean()
      const listed = new Map(
        rows.map(row => {
          const car = publicCarRow(row as Record<string, unknown>)
          return [car.key, car] as const
        })
      )
      response = {
        priceUsd: item.subject.priceUsd,
        groups: await withDirectoryTotals(
          await withFacebookComparables([carComparablesGroup(item, listed)]),
          () => carGroupDirectory(item.subject),
          async ({ query }) =>
            CarCatalogModel.countDocuments(
              carsMatch(
                normalizeCarsQuery(query),
                new Date(),
                (await loadCarCatalogMeta())?.freshDays ?? 4
              )
            ).maxTimeMS(5_000)
        ),
      }
    }
  } catch (error) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({
      statusCode: 503,
      statusMessage: 'Comparables no disponibles por ahora',
      cause: error,
    })
  }
  if (!response) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw notFound()
  }
  setResponseHeader(event, 'cache-control', 'public, max-age=60, s-maxage=300')
  return response
})
