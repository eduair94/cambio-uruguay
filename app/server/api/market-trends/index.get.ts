import type { MarketTrendSummary } from '../../../utils/marketTrends'
import { MarketTrendMetaModel } from '../../models/MarketTrends'
import { connectDb } from '../../utils/db'

/** The `summary` written by currency-market-trends: counts per market, movers and the quotes. */
export default defineEventHandler(
  async (event): Promise<{ summary: MarketTrendSummary | null }> => {
    try {
      await connectDb()
      const summary = await MarketTrendMetaModel.findOne({ key: 'summary' })
        .select({ _id: 0, __v: 0 })
        .maxTimeMS(5_000)
        .lean()
      setResponseHeader(
        event,
        'cache-control',
        'public, max-age=600, s-maxage=600, stale-while-revalidate=86400'
      )
      return { summary: (summary as unknown as MarketTrendSummary | null) ?? null }
    } catch {
      // Mongo caído no tira la página: el veredicto falta, el resto se dibuja.
      setResponseHeader(event, 'cache-control', 'no-store')
      return { summary: null }
    }
  }
)
