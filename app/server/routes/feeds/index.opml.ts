// Sin sufijo de método a propósito (como `x.xml.ts`): responde GET y HEAD.
import { renderOpml } from '../../../utils/rss'
import { feedOpmlOutlines } from '../../../utils/publicFeeds'
import { sendFeed } from '../../utils/feedResponse'

/**
 * `/feeds/index.opml`: todos los feeds públicos en un archivo OPML, para importarlos de una vez en
 * un lector (Feedly, Inoreader, NetNewsWire, Thunderbird…). Sale del registro `PUBLIC_FEEDS`, así
 * que un feed nuevo aparece acá sin tocar este archivo. Ver docs/app/RSS_FEEDS.md.
 */
let body: string | undefined

export default defineEventHandler(event => {
  body ??= renderOpml('Cambio Uruguay: feeds RSS', feedOpmlOutlines(), new Date())
  return sendFeed(event, body, { contentType: 'text/x-opml; charset=utf-8' })
})
