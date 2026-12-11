// Sin sufijo de método a propósito (como `llms-full.txt.ts`): así responde GET y HEAD, y un
// verificador de feeds que pregunta con HEAD no recibe un 404.
import { fetchUsdSnapshot } from '../../utils/linkedinUsd'
import { loadLatestTrendReport } from '../../utils/marketTrendReport'
import { socialCardUrl } from '../../utils/socialCardUrl'
import { founderStatus } from '../../utils/adFreeFounders'
import { FOUNDER_LINKEDIN_DAYS, founderLinkedinPost } from '../../../utils/founderPosts'
import {
  linkedinCard,
  linkedinFeedCacheControl,
  linkedinPostDate,
  pickLinkedinPost,
  renderLinkedinFeed,
  wantsUsd,
} from '../../../utils/linkedinPosts'

/**
 * `/feeds/linkedin.xml`: el post diario de LinkedIn, para el applet de IFTTT
 * "RSS Feed: New feed item → LinkedIn: Share an update" (ver `docs/app/LINKEDIN_FEED.md`).
 *
 * Un solo ítem, el del día (desde las 9 de Montevideo). El borde lo guarda hasta el próximo cambio
 * (`linkedinFeedCacheControl`), así IFTTT no depende de que el origen conteste. `noindex`: no es
 * una página, es la fuente de un robot.
 */
export default defineEventHandler(async event => {
  const now = new Date()
  const date = linkedinPostDate(now)
  // El informe del termómetro gana su día (el siguiente al que se escribió); si la base no contesta,
  // sale lo que tocaba sin él.
  // On a «socio fundador» day the post is the announcement, with the spot count of real payments;
  // the count is read only on those days. If the base does not answer, the day's normal post.
  const [usd, report, founder] = await Promise.all([
    wantsUsd(date) ? fetchUsdSnapshot(now) : Promise.resolve(null),
    loadLatestTrendReport(),
    FOUNDER_LINKEDIN_DAYS[date] ? founderStatus().catch(() => null) : Promise.resolve(null),
  ])
  // A report the builder still cannot read falls back to the day's normal post.
  let post: ReturnType<typeof pickLinkedinPost>
  try {
    post = founderLinkedinPost(date, founder) ?? pickLinkedinPost(date, usd, report)
  } catch {
    post = pickLinkedinPost(date, usd)
  }
  // La tarjeta del post (`utils/socialCards.ts`); sin secreto para firmarla, la OG image de la página.
  const body = renderLinkedinFeed(date, post, now, socialCardUrl(linkedinCard(post)))

  setResponseHeader(event, 'content-type', 'application/rss+xml; charset=utf-8')
  setResponseHeader(event, 'cache-control', linkedinFeedCacheControl(now))
  setResponseHeader(event, 'x-robots-tag', 'noindex')
  return body
})
