// La foto de la tarjeta de un negocio, `/foto/<slug>.jpg` (server/utils/negocioPhoto.ts). Con esa terminación
// Cloudflare la guarda, y sólo la primera visita del día llega acá.
import {
  createError,
  defineEventHandler,
  getRequestIP,
  getRouterParam,
  setResponseHeaders,
} from 'h3'
import { createIpRateLimit } from '../../../../utils/ipRateLimit'
import { negocioPhoto } from '../../../../utils/negocioPhoto'
import { readNegocios, rubroOfRoute } from '../../../../utils/negocios'

/** Fotos nuevas que una misma persona le puede pedir a Google: sin esto, un robot se lleva las del día de todos. */
const newPhotos = createIpRateLimit({ max: 60, windowMs: 60 * 60_000 })

export default defineEventHandler(async event => {
  const rubro = rubroOfRoute(event)
  const slug = /^([a-z0-9-]{2,120})\.jpg$/.exec(getRouterParam(event, 'file') ?? '')?.[1]
  const entry =
    slug && (await readNegocios(rubro))?.entries.find(item => item.slug === slug && item.photo)
  const ip = getRequestIP(event, { xForwardedFor: true }) || 'unknown'
  const photo =
    entry &&
    (await negocioPhoto(rubro.key, entry.placeId, () => newPhotos(ip, Date.now())).catch(error => {
      console.warn(`[negocios] no se pudo leer la foto de ${slug}`, error)
      return null
    }))
  if (photo === 'later') {
    // Es de este visitante: que Cloudflare no se la conteste a los demás.
    setResponseHeaders(event, { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' })
    throw createError({ statusCode: 429, statusMessage: 'Muchas fotos nuevas' })
  }
  setResponseHeaders(event, {
    'X-Robots-Tag': 'noindex',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': photo ? 'public, max-age=86400' : 'public, max-age=600',
  })
  if (!photo) throw createError({ statusCode: 404, statusMessage: 'Sin foto' })
  setResponseHeaders(event, { 'Content-Type': photo.type })
  return Buffer.from(photo.bytes)
})
