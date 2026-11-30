import { MARKET_TREND_MONTH_PATTERN, type MarketTrendReport } from '../../../../utils/marketTrends'
import { MarketTrendReportModel } from '../../../models/MarketTrends'
import { connectDb } from '../../../utils/db'

/** One frozen monthly report (`AAAA-MM`); `report: null` when that month has none, 503 if Mongo fails. */
export default defineEventHandler(async (event): Promise<{ report: MarketTrendReport | null }> => {
  const month = getRouterParam(event, 'month') ?? ''
  if (!MARKET_TREND_MONTH_PATTERN.test(month))
    throw createError({ statusCode: 400, statusMessage: 'Invalid month' })
  try {
    await connectDb()
    const report = await MarketTrendReportModel.findOne({ key: month })
      .select({ _id: 0, __v: 0 })
      .maxTimeMS(5_000)
      .lean()
    setResponseHeader(
      event,
      'cache-control',
      'public, max-age=600, s-maxage=600, stale-while-revalidate=86400'
    )
    return { report: (report as unknown as MarketTrendReport | null) ?? null }
  } catch {
    // Not "no report": a 404 here would make the page (and the edge) say a report that exists does
    // not. The page turns this into its own 503.
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({ statusCode: 503, statusMessage: 'Report temporarily unavailable' })
  }
})
