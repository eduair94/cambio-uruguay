// Una ficha de /apps-hechas-en-uruguay/<slug>, con sus vecinas. Oculta, borrador o inexistente → 404;
// Mongo caído → 503 (un 404 le diría a Google que la borre).
import { normalizeSlug, readPublishedApps } from '../../utils/appsHechas'
import { type FichaResponse, fichaRelated } from '../../../utils/appsHechasFicha'

export default defineEventHandler(async (event): Promise<FichaResponse> => {
  const slug = normalizeSlug(getRouterParam(event, 'slug') ?? '')
  const { items, unavailable } = await readPublishedApps()
  if (unavailable) {
    throw createError({ statusCode: 503, statusMessage: 'No pudimos cargar la ficha' })
  }
  const app = items.find(item => item.id === slug)
  if (!app) throw createError({ statusCode: 404, statusMessage: 'No existe esa app' })
  setResponseHeader(
    event,
    'cache-control',
    'public, max-age=300, s-maxage=600, stale-while-revalidate=86400'
  )
  return { ...app, related: fichaRelated(app, items) }
})
