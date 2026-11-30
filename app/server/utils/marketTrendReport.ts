import { isReportMonth, type MarketTrendReport } from '../../utils/marketTrends'
import { MarketTrendReportModel } from '../models/MarketTrends'
import { connectDb } from './db'

/**
 * The most recent frozen monthly report of the termómetro, for the social feeds. Null when there is
 * none yet or Mongo does not answer: the feeds then publish what they would have without it.
 */
export async function loadLatestTrendReport(): Promise<MarketTrendReport | null> {
  try {
    await connectDb()
    const doc = await MarketTrendReportModel.findOne({})
      .sort({ key: -1 })
      .select({ _id: 0, __v: 0 })
      .maxTimeMS(5_000)
      .lean<MarketTrendReport | null>()
    if (!doc || !isReportMonth(doc.key) || !Array.isArray(doc.headlines)) return null
    return doc
  } catch {
    return null
  }
}
