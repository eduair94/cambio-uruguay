import { ClosedListingMetaModel, ClosedListingModel } from '../models/ClosedListing'
import { connectDb } from '../utils/db'
import {
  CLOSED_PER_PAGE,
  CLOSED_ROW_PROJECTION,
  closedEmptyList,
  closedListMatch,
  closedNormalizeQuery,
  closedSortSpec,
  closedTextMatch,
  closedTotal,
  type ClosedCounts,
  type ClosedListResponse,
  type ClosedPublicListing,
  type ClosedRubro,
  type ClosedState,
} from '../../utils/closedListings'

/**
 * El listado de `/avisos-vendidos-uruguay`: los avisos que dejaron de ofrecerse en los últimos 60
 * días. Los conteos por rubro y estado salen de la corrida; sólo una búsqueda por texto los recalcula.
 * Sin documento de corrida es `preparing`, y una base que no contesta es `unavailable` sin caché.
 */
export default defineEventHandler(async (event): Promise<ClosedListResponse> => {
  const query = closedNormalizeQuery(getQuery(event) as Record<string, unknown>)
  try {
    await connectDb()
    const meta = await ClosedListingMetaModel.findOne({ key: 'uy' }, { _id: 0 })
      .maxTimeMS(5_000)
      .lean()
    if (!meta) {
      setResponseHeader(event, 'cache-control', 'no-store')
      return closedEmptyList(query, 'preparing')
    }
    let counts = meta.counts
    if (query.q) {
      const rows = await ClosedListingModel.aggregate<{
        _id: { rubro: ClosedRubro; state: ClosedState }
        n: number
      }>([
        { $match: closedTextMatch(query.q) },
        { $group: { _id: { rubro: '$rubro', state: '$state' }, n: { $sum: 1 } } },
      ]).option({ maxTimeMS: 10_000 })
      counts = {}
      for (const { _id, n } of rows)
        (counts[_id.rubro] ??= {} as ClosedCounts[ClosedRubro])![_id.state] = n
    }
    const total = closedTotal(counts, query)
    const items = total
      ? ((await ClosedListingModel.find(closedListMatch(query))
          .select(CLOSED_ROW_PROJECTION)
          .sort(closedSortSpec(query.orden))
          .skip((query.pagina - 1) * CLOSED_PER_PAGE)
          .limit(CLOSED_PER_PAGE)
          .maxTimeMS(10_000)
          .lean()) as unknown as ClosedPublicListing[])
      : []
    setResponseHeader(
      event,
      'cache-control',
      'public, max-age=600, s-maxage=600, stale-while-revalidate=86400'
    )
    return {
      status: 'ok',
      generatedAt: meta.generatedAt,
      total,
      page: query.pagina,
      perPage: CLOSED_PER_PAGE,
      items,
      counts,
    }
  } catch {
    setResponseHeader(event, 'cache-control', 'no-store')
    return closedEmptyList(query, 'unavailable')
  }
})
