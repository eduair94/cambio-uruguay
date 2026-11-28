import { socialBackgroundRequests } from '../../../utils/socialBackgrounds'

/**
 * `GET /api/social/backgrounds`: la lista de grabados que tiene que tener cada post que sale por
 * IFTTT. La lee `currency-social-images` (raíz, `classes/socialcards/backgrounds.ts`) y dibuja lo que
 * falta. Son los textos de posts que ya se publican: nada privado.
 */
export default defineEventHandler(event => {
  setResponseHeader(event, 'cache-control', 'public, max-age=0, s-maxage=3600')
  setResponseHeader(event, 'x-robots-tag', 'noindex')
  return { items: socialBackgroundRequests() }
})
