// La foto de la tarjeta de un negocio, `/foto/<slug>.jpg` (server/utils/negocioPhoto.ts). Con esa terminación
// Cloudflare la guarda, y sólo la primera visita del día llega acá.
import { createError, defineEventHandler, getRouterParam, setResponseHeaders } from 'h3'
import { negocioPhoto } from '../../../../utils/negocioPhoto'
import { readNegocios, rubroOfRoute } from '../../../../utils/negocios'

export default defineEventHandler(async event => {
  const rubro = rubroOfRoute(event)
  const slug = /^([a-z0-9-]{2,120})\.jpg$/.exec(getRouterParam(event, 'file') ?? '')?.[1]
  const entry =
    slug && (await readNegocios(rubro))?.entries.find(item => item.slug === slug && item.photo)
  const photo =
    entry &&
    (await negocioPhoto(rubro.key, entry.placeId).catch(error => {
      console.warn(`[negocios] no se pudo leer la foto de ${slug}`, error)
      return null
    }))
  setResponseHeaders(event, {
    'X-Robots-Tag': 'noindex',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': photo ? 'public, max-age=86400' : 'public, max-age=600',
  })
  if (!photo) throw createError({ statusCode: 404, statusMessage: 'Sin foto' })
  setResponseHeaders(event, { 'Content-Type': photo.type })
  return Buffer.from(photo.bytes)
})
