import { buildRentalBarrioPage } from '../../../utils/rentalBarrio'
import {
  barrioTrendKeys,
  barrioTrendOpen,
  MARKET_TRENDS_MAX_KEYS,
  pickLargestTrend,
  type MarketTrendPublicDoc,
} from '../../../utils/marketTrends'
import { MarketTrendModel } from '../../models/MarketTrends'
import { connectDb } from '../../utils/db'
import { rentalBarrioNeighborhoodSpellings } from '../../utils/rentalBarrio'
import { loadRentalZoneSnapshots } from '../../utils/rentalZones'

const SLUG = /^[a-z0-9-]{1,80}$/

/**
 * The rent trend ("all homes, any bedrooms", pesos) of the barrio page /alquiler/<dep>/<barrio>.
 * The page's response strips the raw spellings of the barrio's name, and the backend keys its
 * series by those spellings (`b:<marketSlug(dep)>:<marketSlug(spelling)>`), so the barrio is
 * resolved here from the same memoized snapshot the page reads (`loadRentalBarrio` minus its
 * listings query). Several spellings can each have a series; the one with the most adverts wins.
 * Null when the barrio page is not indexable: a verdict must not outrank the page's own caution,
 * and null for every barrio before MARKET_TRENDS_BARRIO_FROM (an open measurement window).
 */
export default defineEventHandler(
  async (event): Promise<{ trend: MarketTrendPublicDoc | null }> => {
    const query = getQuery(event)
    const department = String(query.department ?? '')
    const barrio = String(query.barrio ?? '')
    if (!SLUG.test(department) || !SLUG.test(barrio))
      throw createError({ statusCode: 400, statusMessage: 'Invalid barrio' })
    // The barrio pages sit inside an open measurement window until MARKET_TRENDS_BARRIO_FROM
    // (docs/app/MARKET_TRENDS.md): no block there before that Montevideo day. Short cache, so the
    // block appears within minutes of the gate lifting.
    if (!barrioTrendOpen()) {
      setResponseHeader(event, 'cache-control', 'public, max-age=300, s-maxage=300')
      return { trend: null }
    }
    try {
      const page = buildRentalBarrioPage(await loadRentalZoneSnapshots(), department, barrio)
      const keys =
        page?.indexable === true
          ? barrioTrendKeys(page.department, [
              page.neighborhood,
              ...rentalBarrioNeighborhoodSpellings(page.spellings),
            ]).slice(0, MARKET_TRENDS_MAX_KEYS)
          : []
      let trend: MarketTrendPublicDoc | null = null
      if (keys.length) {
        await connectDb()
        const docs = await MarketTrendModel.find({ key: { $in: keys } })
          .select({ _id: 0, __v: 0, history: 0 })
          .limit(MARKET_TRENDS_MAX_KEYS)
          .maxTimeMS(5_000)
          .lean()
        trend = pickLargestTrend(docs as unknown as MarketTrendPublicDoc[])
      }
      setResponseHeader(
        event,
        'cache-control',
        'public, max-age=600, s-maxage=600, stale-while-revalidate=86400'
      )
      return { trend }
    } catch {
      setResponseHeader(event, 'cache-control', 'no-store')
      return { trend: null }
    }
  }
)
