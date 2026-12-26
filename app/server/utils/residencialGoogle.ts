// Las opiniones y las fotos que Google Maps tiene de un residencial, pedidas EN VIVO cuando alguien toca el
// botón de su página y nunca guardadas: las condiciones de Places no dejan archivar esos campos (el mismo
// criterio de googlePlaceContact.ts). De las fotos, sólo las que subió el propio negocio: las de visitantes
// muestran residentes.
import type { ResidencialGoogleLive, ResidencialReview } from '../../utils/residenciales'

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
export async function readResidencialGoogle(
  placeId: string,
  google: GoogleGateway
): Promise<ResidencialGoogleLive | null> {
  const place = await google
    .details(placeId, FIELDS)
    .then(answer => (answer.status === 'OK' ? answer.result : null))
    .catch(() => null)
  if (!place) return null

  const reviews = (place.reviews ?? []).flatMap((review): ResidencialReview[] =>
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
