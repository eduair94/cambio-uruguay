// Una ficha de /apps-hechas-en-uruguay/<slug>. Oculta, borrador o inexistente → 404; Mongo caído →
// 503 (un 404 le diría a Google que la borre).
import { AppUyModel } from '../../models/AppUy'
import { connectDb } from '../../utils/db'
import { APPS_HECHAS_PROJECTION, normalizeSlug, toPublicApp } from '../../utils/appsHechas'
import type { AppUyDoc, HechaEnUyPublic } from '../../../utils/appsHechasEnUruguay'

export default defineEventHandler(async (event): Promise<HechaEnUyPublic> => {
  const slug = normalizeSlug(getRouterParam(event, 'slug') ?? '')
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw createError({ statusCode: 404, statusMessage: 'No existe esa app' })
  }
  let doc: AppUyDoc | null
  try {
    await connectDb()
    doc = await AppUyModel.findOne({ slug, status: 'published' }, APPS_HECHAS_PROJECTION)
      .maxTimeMS(5000)
      .lean<AppUyDoc>()
  } catch (error) {
    console.warn('[apps-hechas] ficha sin base:', (error as Error).message)
    throw createError({ statusCode: 503, statusMessage: 'No pudimos cargar la ficha' })
  }
  if (!doc) throw createError({ statusCode: 404, statusMessage: 'No existe esa app' })
  setResponseHeader(
    event,
    'cache-control',
    'public, max-age=300, s-maxage=600, stale-while-revalidate=86400'
  )
  return toPublicApp(doc)
})
