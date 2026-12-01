// Una guía «Cómo sacar la tarjeta X», ya armada para la página /como-sacar-tarjeta/<slug>.
//
// Existe para que el relevamiento entero (las 32 guías) no viaje al navegador: la página pide sólo
// la suya. Un slug que no es de ninguna ficha es 404, el mismo que da la guarda de la ruta.
import { cardGuidePage, type CardGuidePage } from '../../utils/cardGuides'

/** Los slugs de las fichas: minúsculas, dígitos y guiones. */
const SLUG_RE = /^[a-z0-9-]{1,60}$/

export default defineEventHandler((event): CardGuidePage => {
  const slug = String(getRouterParam(event, 'slug') ?? '').toLowerCase()
  const page = SLUG_RE.test(slug) ? cardGuidePage(slug) : undefined
  if (!page) throw createError({ statusCode: 404, statusMessage: 'Guía no encontrada' })
  setResponseHeader(event, 'Cache-Control', 'public, max-age=300, s-maxage=3600')
  return page
})
