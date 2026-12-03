// Sin sufijo de método a propósito (como `x.xml.ts`): responde GET y HEAD.
import { renderRss, latestItemDate } from '../../../utils/rss'
import { feedById, feedChannel } from '../../../utils/publicFeeds'
import { termometroFeedItems } from '../../../utils/publicFeedItems'
import type { MarketTrendReport } from '../../../utils/marketTrends'
import { MarketTrendReportModel } from '../../models/MarketTrends'
import { connectDb } from '../../utils/db'
import { feedUnavailable, sendFeed } from '../../utils/feedResponse'

/**
 * `/feeds/termometro.xml`: un ítem por informe mensual del termómetro del mercado
 * (`currency-market-trends` los inserta una vez, los días 1–7, y no los reescribe). Cada ítem lleva
 * los titulares del informe, que son plantillas con cifras y nunca texto de IA. Ver
 * docs/app/RSS_FEEDS.md.
 */
export default defineEventHandler(async event => {
  const feed = feedById('termometro')
  let items
  try {
    await connectDb()
    const reports = await MarketTrendReportModel.find({})
      .select({ _id: 0, month: 1, generatedAt: 1, dataAsOf: 1, headlines: 1 })
      .sort({ month: -1 })
      .limit(feed.maxItems)
      .maxTimeMS(5_000)
      .lean<Pick<MarketTrendReport, 'month' | 'generatedAt' | 'dataAsOf' | 'headlines'>[]>()
    items = termometroFeedItems(reports.filter(r => typeof r.month === 'string'))
  } catch {
    feedUnavailable(event)
  }
  return sendFeed(event, renderRss(feedChannel(feed, items)), {
    contentType: 'application/rss+xml; charset=utf-8',
    lastModified: latestItemDate(items),
  })
})
