// Sin sufijo de método a propósito (como `x.xml.ts`): responde GET y HEAD.
import { renderRss, latestItemDate } from '../../../utils/rss'
import { feedById, feedChannel } from '../../../utils/publicFeeds'
import { blogFeedItems } from '../../../utils/publicFeedItems'
import { renderBlogMarkdown } from '../../../utils/blogMarkdown'
import { getPost, listPosts } from '../../utils/blog'
import { feedUnavailable, sendFeed } from '../../utils/feedResponse'

/**
 * `/feeds/blog.xml`: los artículos del blog, del más nuevo al más viejo, con el texto completo en
 * `content:encoded` (el mismo HTML saneado que dibuja `/blog/<slug>`). Ver docs/app/RSS_FEEDS.md.
 *
 * A diferencia de `/api/blog`, NO dispara la generación del día: un lector que pide el feed cada
 * cinco minutos no tiene que ser quien llama a la IA.
 */
export default defineEventHandler(async event => {
  const feed = feedById('blog')
  let items
  try {
    const summaries = await listPosts(feed.maxItems)
    const posts = await Promise.all(
      summaries.map(async s => ({ ...s, body: (await getPost(s.slug))?.body }))
    )
    items = blogFeedItems(posts, renderBlogMarkdown)
  } catch {
    feedUnavailable(event)
  }
  return sendFeed(event, renderRss(feedChannel(feed, items)), {
    contentType: 'application/rss+xml; charset=utf-8',
    lastModified: latestItemDate(items),
  })
})
