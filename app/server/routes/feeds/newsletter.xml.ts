// Sin sufijo de método a propósito (como `x.xml.ts`): responde GET y HEAD.
import { renderRss, latestItemDate } from '../../../utils/rss'
import { feedById, feedChannel } from '../../../utils/publicFeeds'
import { newsletterFeedItems } from '../../../utils/publicFeedItems'
import { issueSummary, issueTitle } from '../../../utils/newsletterIssue'
import { listFullIssues } from '../../utils/newsletterArchive'
import { feedUnavailable, sendFeed } from '../../utils/feedResponse'

/**
 * `/feeds/newsletter.xml`: una edición por día con la tabla de cotizaciones de ese día (mejor
 * venta, variación y quién paga mejor la compra) y sus titulares. Es el feed para quien quiere "el
 * dólar de hoy" en un lector, un canal de Slack o Discord, o un tablero. Ver docs/app/RSS_FEEDS.md.
 *
 * Título y resumen se derivan al leer (`issueTitle`/`issueSummary`), como en el archivo: una
 * corrección del texto alcanza a todas las ediciones sin tocar el `guid`, que es la URL del día.
 */
export default defineEventHandler(async event => {
  const feed = feedById('newsletter')
  let items
  try {
    const issues = await listFullIssues(feed.maxItems)
    items = newsletterFeedItems(
      issues.map(i => ({ ...i, title: issueTitle(i), summary: issueSummary(i) }))
    )
  } catch {
    feedUnavailable(event)
  }
  return sendFeed(event, renderRss(feedChannel(feed, items)), {
    contentType: 'application/rss+xml; charset=utf-8',
    lastModified: latestItemDate(items),
  })
})
