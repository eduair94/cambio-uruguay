// Las opiniones y las fotos que Google Maps tiene de un negocio (residenciales, /negocios-uruguay), pedidas
// EN VIVO cuando alguien toca el botón de su página y nunca guardadas: las condiciones de Places no dejan
// archivar esos campos (el mismo criterio de googlePlaceContact.ts). De las fotos, sólo las que subió el
// propio negocio: las de visitantes muestran gente.
import {
  type H3Event,
  createError,
  defineEventHandler,
  getRequestHeader,
  getRequestIP,
  getRouterParam,
  setResponseHeader,
} from 'h3'
import type { PlaceGoogleLive, PlaceReview } from '../../utils/placeGoogle'
import { createIpRateLimit } from './ipRateLimit'

const FIELDS = 'name,rating,user_ratings_total,url,reviews,photos'
const PHOTOS_MAX = 4
const PHOTO_WIDTH = 800
const PHOTO_MAX_BYTES = 600_000

interface RawPlace {
  name?: string
  rating?: number
  user_ratings_total?: number
  url?: string
  reviews?: {
    author_name?: string
    author_url?: string
    rating?: number
    relative_time_description?: string
    text?: string
  }[]
  photos?: { photo_reference?: string; html_attributions?: string[] }[]
}
export interface GoogleGateway {
  details: (placeId: string, fields: string) => Promise<{ status?: string; result?: RawPlace }>
  photo: (reference: string, width: number) => Promise<Uint8Array>
}

const plain = (html: string): string =>
  html
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .trim()
    .toLowerCase()
const googleUrl = (value: unknown): string | null => {
  try {
    const url = new URL(String(value))
    return url.protocol === 'https:' && /(?:^|\.)google\.com$/.test(url.hostname) ? url.href : null
  } catch {
    return null
  }
}

/** null si Google no contestó. */
export async function readPlaceGoogleLive(
  placeId: string,
  google: GoogleGateway
): Promise<PlaceGoogleLive | null> {
  const place = await google
    .details(placeId, FIELDS)
    .then(answer => (answer.status === 'OK' ? answer.result : null))
    .catch(() => null)
  if (!place) return null

  const reviews = (place.reviews ?? []).flatMap((review): PlaceReview[] =>
    review.author_name && review.text?.trim() && review.rating
      ? [
          {
            author: review.author_name,
            authorUrl: googleUrl(review.author_url),
            rating: review.rating,
            when: review.relative_time_description ?? '',
            text: review.text.trim(),
          },
        ]
      : []
  )
  const own = plain(place.name ?? '')
  const references = (place.photos ?? [])
    .filter(photo => own && photo.html_attributions?.some(html => plain(html) === own))
    .flatMap(photo => photo.photo_reference ?? [])
    .slice(0, PHOTOS_MAX)
  const photos = await Promise.all(
    references.map(reference =>
      google
        .photo(reference, PHOTO_WIDTH)
        .then(bytes => {
          const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8
          return isJpeg && bytes.length <= PHOTO_MAX_BYTES
            ? `data:image/jpeg;base64,${Buffer.from(bytes).toString('base64')}`
            : null
        })
        .catch(() => null)
    )
  )
  return {
    rating: place.rating || null,
    count: place.user_ratings_total ?? 0,
    url: googleUrl(place.url),
    reviews,
    photos: photos.filter(photo => photo !== null),
  }
}

const MINUTE = 60_000
/**
 * La ruta `/api/<directorio>/google/<slug>`. Google cobra cada pedido: sólo negocios publicados, con tope por
 * visitante, por minuto y por día. Los topes son por proceso (hay dos) y por directorio.
 */
export function definePlaceGoogleHandler(
  directory: string,
  placeIdOf: (event: H3Event, slug: string) => Promise<string | null | undefined>
) {
  const perVisitor = createIpRateLimit({ max: 5, windowMs: MINUTE })
  const perMinute = createIpRateLimit({ max: 15, windowMs: MINUTE })
  const perDay = createIpRateLimit({ max: 60, windowMs: 24 * 60 * MINUTE })
  return defineEventHandler(async (event): Promise<PlaceGoogleLive> => {
    setResponseHeader(event, 'Cache-Control', 'no-store, max-age=0')
    setResponseHeader(event, 'CDN-Cache-Control', 'no-store')
    setResponseHeader(event, 'X-Robots-Tag', 'noindex')
    const slug = getRouterParam(event, 'slug') ?? ''
    const placeId = await placeIdOf(event, slug)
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

    const live = await readPlaceGoogleLive(placeId, {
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
      console.warn(`[${directory}] Google Maps no contestó por ${slug}`)
      throw createError({ statusCode: 502, statusMessage: 'Google Maps no contestó' })
    }
    return live
  })
}
