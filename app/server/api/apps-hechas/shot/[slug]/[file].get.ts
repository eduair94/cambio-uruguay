// Los bytes de una captura: /api/apps-hechas/shot/<slug>/<kind>-<hash>.webp. Inmutable por un año
// porque el hash cambia con cada captura; un hash viejo (HTML en caché después de una recaptura)
// redirige al vigente en vez de dejar una imagen rota.
import { AppUyShotModel } from '../../../../models/AppUyShot'
import { connectDb } from '../../../../utils/db'
import { appsHechasShotSrc, normalizeSlug } from '../../../../utils/appsHechas'

export default defineEventHandler(async event => {
  const slug = normalizeSlug(getRouterParam(event, 'slug') ?? '')
  const match = /^(desktop|mobile)-([0-9a-f]{12})\.webp$/.exec(getRouterParam(event, 'file') ?? '')
  if (!slug || !match) throw createError({ statusCode: 404 })
  const [, kind, hash] = match
  await connectDb()
  const shot = await AppUyShotModel.findOne({ slug, kind }, { _id: 0, hash: 1, webp: 1 })
    .maxTimeMS(5000)
    .lean()
  if (!shot) throw createError({ statusCode: 404 })
  if (shot.hash !== hash) {
    setResponseHeader(event, 'cache-control', 'public, max-age=300')
    return sendRedirect(event, appsHechasShotSrc(slug, kind!, shot.hash), 302)
  }
  setResponseHeader(event, 'content-type', 'image/webp')
  setResponseHeader(event, 'cache-control', 'public, max-age=31536000, immutable')
  const bytes = shot.webp as unknown as { buffer?: ArrayBuffer } | Buffer
  return Buffer.isBuffer(bytes) ? bytes : Buffer.from((bytes as { buffer: ArrayBuffer }).buffer)
})
