import { sanitizeTrendReport, type MarketTrendReport } from '../../utils/marketTrends'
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
      .lean<unknown>()
    // `strict: false`: the feeds build their text and guid from the month, so a report whose key
    // is not a month (or has no headline with text) is no report at all.
    return sanitizeTrendReport(doc)
  } catch {
    return null
  }
}
