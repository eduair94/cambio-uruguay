// «Ver opiniones y fotos de Google Maps» de la página de un residencial (server/utils/residencialGoogle.ts).
// Google cobra cada pedido: sólo residenciales publicados, con tope por visitante, por minuto y por día.
import type { ResidencialGoogleLive } from '../../../../utils/residenciales'
import { createIpRateLimit } from '../../../utils/ipRateLimit'
import { readResidencialGoogle } from '../../../utils/residencialGoogle'
import { readResidenciales } from '../../../utils/residenciales'

const MINUTE = 60_000
// Por proceso, y hay dos.
const perVisitor = createIpRateLimit({ max: 5, windowMs: MINUTE })
const perMinute = createIpRateLimit({ max: 15, windowMs: MINUTE })
const perDay = createIpRateLimit({ max: 60, windowMs: 24 * 60 * MINUTE })

export default defineEventHandler(async (event): Promise<ResidencialGoogleLive> => {
  setResponseHeader(event, 'Cache-Control', 'no-store, max-age=0')
  setResponseHeader(event, 'CDN-Cache-Control', 'no-store')
  setResponseHeader(event, 'X-Robots-Tag', 'noindex')
  const slug = getRouterParam(event, 'slug') ?? ''
  const document = await readResidenciales()
  const placeId = document?.entries.find(entry => entry.slug === slug)?.google?.placeId
  if (!placeId) throw createError({ statusCode: 404, statusMessage: 'Sin ficha en Google Maps' })

  const { casasReviews, movingReviews } = useRuntimeConfig()
  const base = String(movingReviews?.gmapsUrl || casasReviews?.gmapsUrl || '').replace(/\/+$/, '')
  if (!base) throw createError({ statusCode: 503, statusMessage: 'Sin configurar' })
  const now = Date.now()
  const ip =
    getRequestHeader(event, 'cf-connecting-ip') ||
    getRequestIP(event, { xForwardedFor: true }) ||
    'unknown'
  if (!perVisitor(ip, now) || !perMinute('all', now) || !perDay('all', now))
    throw createError({ statusCode: 429, statusMessage: 'Demasiadas consultas' })

  const live = await readResidencialGoogle(placeId, {
    details: (id, fields) =>
      $fetch(`${base}/placeDetails`, {
        params: { place_id: id, fields, language: 'es' },
        timeout: 15_000,
        retry: 0,
      }),
    photo: async (reference, width) =>
      new Uint8Array(
        await $fetch<ArrayBuffer>(`${base}/placePhoto`, {
          params: { maxwidth: width, photoreference: reference },
          responseType: 'arrayBuffer',
          timeout: 15_000,
          retry: 0,
        })
      ),
  })
  if (!live) {
    console.warn(`[residenciales] Google Maps no contestó por ${slug}`)
    throw createError({ statusCode: 502, statusMessage: 'Google Maps no contestó' })
  }
  return live
})
