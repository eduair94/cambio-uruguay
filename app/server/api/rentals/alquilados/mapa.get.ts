import { closedRentalSearch, closedRentalsModel } from '../../../utils/closedRentals'
import { connectDb } from '../../../utils/db'
import { RENTAL_CLOSED_STALE_DAYS } from '../../../../utils/rentalClosed'
import type { RentalMapPoint, RentalMapResponse } from '../../../../utils/rentals'
import { RENTAL_MAP_LIMIT, buildRentalMap } from '../mapa.get'

/** Los puntos de `/alquileres-uruguay/alquilados`: los del mapa de siempre, sin su memoria. */
export default defineEventHandler(async (event): Promise<RentalMapResponse> => {
  const raw = getQuery(event) as Record<string, unknown>
  try {
    await connectDb()
    const { query, serviceZones } = await closedRentalSearch(raw)
    const { value } = await buildRentalMap(query, [], serviceZones, {
      model: closedRentalsModel(raw),
      staleDays: RENTAL_CLOSED_STALE_DAYS,
    })
    setResponseHeader(event, 'cache-control', 'public, max-age=30, s-maxage=60')
    return {
      points: value.points as RentalMapPoint[],
      total: value.total,
      located: value.located,
      shown: value.points.length,
      limit: RENTAL_MAP_LIMIT,
    }
  } catch (error) {
    console.error('[api/rentals/alquilados/mapa] failed', error)
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({
      statusCode: 503,
      statusMessage: 'Rental map is temporarily unavailable',
      cause: error,
    })
  }
})
