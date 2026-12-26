import { isMarketSeriesKey } from '../../../utils/marketSeries'
import type { LandingPriceValue } from '../../../utils/searchLandings/housing'
import { MarketSeriesModel } from '../../models/MarketSeries'
import { connectDb } from '../../utils/db'

/** More rows than this is no longer a table someone reads. */
const MAX_KEYS = 30

/**
 * Today's asking prices of a few cohorts, one small row each: the price table of a search page
 * (`/casas-en-venta/pocitos`). `series.get.ts` returns the whole history of one cohort instead.
 * A cohort without a price is simply absent.
 */
export default defineEventHandler(async (event): Promise<{ values: LandingPriceValue[] }> => {
  const keys = String(getQuery(event).keys ?? '').split(',')
  if (keys.length > MAX_KEYS || !keys.every(isMarketSeriesKey))
    throw createError({ statusCode: 400, statusMessage: 'Invalid series keys' })
  try {
    await connectDb()
    const docs = await MarketSeriesModel.find({ key: { $in: keys } })
      .select({ _id: 0, key: 1, latest: 1 })
      .maxTimeMS(3_000)
      .lean()
    setResponseHeader(
      event,
      'cache-control',
      'public, max-age=600, s-maxage=600, stale-while-revalidate=86400'
    )
    return {
      values: docs.flatMap(({ key, latest }) =>
        latest?.med != null && latest.p25 != null && latest.p75 != null
          ? [
              {
                key,
                day: latest.d,
                n: latest.n,
                p25: latest.p25,
                med: latest.med,
                p75: latest.p75,
                m2: latest.m2?.med ?? null,
              },
            ]
          : []
      ),
    }
  } catch {
    // The table is an extra under the adverts: without the base the page shows the adverts alone.
    setResponseHeader(event, 'cache-control', 'no-store')
    return { values: [] }
  }
})
