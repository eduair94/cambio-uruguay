import {
  isMarketTrendKey,
  MARKET_TRENDS_MAX_KEYS,
  type MarketTrendPublicDoc,
} from '../../../utils/marketTrends'
import { MarketTrendModel } from '../../models/MarketTrends'
import { connectDb } from '../../utils/db'

/**
 * Up to MARKET_TRENDS_MAX_KEYS trend documents, without their verdict history. A key with no
 * document is simply absent from `docs`: the page renders nothing for it.
 */
export default defineEventHandler(async (event): Promise<{ docs: MarketTrendPublicDoc[] }> => {
  const raw = getQuery(event).keys
  if (typeof raw !== 'string' || raw.length > 4_000)
    throw createError({ statusCode: 400, statusMessage: 'Invalid keys' })
  const keys = [...new Set(raw.split(',').filter(Boolean))]
  if (!keys.length || keys.length > MARKET_TRENDS_MAX_KEYS || !keys.every(isMarketTrendKey))
    throw createError({ statusCode: 400, statusMessage: 'Invalid keys' })
  try {
    await connectDb()
    const docs = await MarketTrendModel.find({ key: { $in: keys } })
      .select({ _id: 0, __v: 0, history: 0 })
      .limit(MARKET_TRENDS_MAX_KEYS)
      .maxTimeMS(5_000)
      .lean()
    setResponseHeader(
      event,
      'cache-control',
      'public, max-age=600, s-maxage=600, stale-while-revalidate=86400'
    )
    return { docs: docs as unknown as MarketTrendPublicDoc[] }
  } catch {
    setResponseHeader(event, 'cache-control', 'no-store')
    return { docs: [] }
  }
})
