// Sin sufijo de método a propósito (como `x.xml.ts`): responde GET y HEAD.
import { renderRss, latestItemDate } from '../../../utils/rss'
import { feedById, feedChannel } from '../../../utils/publicFeeds'
import { notaFeedItems } from '../../../utils/publicFeedItems'
import { loadNotas } from '../../utils/actualidad'
import { feedUnavailable, sendFeed } from '../../utils/feedResponse'

/** `/feeds/actualidad.xml`: un ítem por nota de /actualidad. Ver docs/app/RSS_FEEDS.md. */
export default defineEventHandler(async event => {
  const feed = feedById('actualidad')
  let items
  try {
    items = notaFeedItems(await loadNotas({ limit: feed.maxItems }))
  } catch {
    feedUnavailable(event)
  }
  return sendFeed(event, renderRss(feedChannel(feed, items)), {
    contentType: 'application/rss+xml; charset=utf-8',
    lastModified: latestItemDate(items),
  })
})
