// Sin sufijo de método a propósito (como `x.xml.ts`): responde GET y HEAD.
import { renderRss, latestItemDate } from '../../../utils/rss'
import { feedById, feedChannel } from '../../../utils/publicFeeds'
import { siteChangeFeedItems } from '../../../utils/publicFeedItems'
import { SITE_CHANGES } from '../../../utils/siteChangelog'
import { sendFeed } from '../../utils/feedResponse'

/**
 * `/feeds/novedades.xml`: el registro de `/novedades` (lo nuevo, lo mejorado y lo arreglado en el
 * sitio). El registro es un módulo estático, así que el XML se arma una vez por proceso y sólo
 * cambia con un deploy. Ver docs/app/RSS_FEEDS.md.
 */
let body: string | undefined
let lastModified: Date | null = null

export default defineEventHandler(event => {
  if (body === undefined) {
    const feed = feedById('novedades')
    const items = siteChangeFeedItems(SITE_CHANGES)
    body = renderRss(feedChannel(feed, items))
    lastModified = latestItemDate(items)
  }
  return sendFeed(event, body, {
    contentType: 'application/rss+xml; charset=utf-8',
    lastModified,
  })
})
