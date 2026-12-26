import {
  RENTAL_SOURCE_LABEL,
  normalizeRentalQuery,
  rentalQueryToParams,
  type RentalCardPhoto,
  type RentalCurrency,
  type RentalListItem,
  type RentalOffer,
  type RentalPublicProperty,
} from './rentals'
import { closedScopeOf, closedScopeParams } from './closedScope'
import { dateLocale } from './format'
import { rentalSavedSafeUrl } from './rentalSaved'
import { photoUrlExpired } from './photoSizes'
import type { PropertyPhotoRef } from './photoViewer'

export const RENTAL_RETURN_STORAGE = 'cu_rental_return_v1'

export function rentalPropertyPath(key: string): string {
  return `/alquileres/${encodeURIComponent(key)}`
}

export function rentalNumberLocale(locale: string): string {
  return locale.startsWith('en') ? 'en-US' : locale.startsWith('pt') ? 'pt-BR' : 'es-UY'
}

export function rentalNumber(value: number, locale = 'es'): string {
  return new Intl.NumberFormat(rentalNumberLocale(locale), { maximumFractionDigits: 0 }).format(
    value
  )
}

export function rentalMoney(
  value: number,
  currency: RentalCurrency = 'UYU',
  locale = 'es'
): string {
  return `${currency === 'USD' ? 'US$' : '$'} ${rentalNumber(value, locale)}`
}

/**
 * Sólo para PRESENTAR: el mismo texto con espacios que no cortan, para que «$ 541» o «45 m²» nunca
 * queden con el «$» al final de un renglón y el número en el siguiente (medido el 4/12/2026: 4 de
 * 24 tarjetas a 390 px). `rentalMoney` sigue con el espacio común porque alimenta títulos, la
 * descripción para buscadores y los textos de compartir, que no se dibujan en un renglón angosto.
 */
export function rentalTight(text: string): string {
  return text.replace(/ /g, '\u00A0')
}

/**
 * «Apartamento · 2 dormitorios · $ 541/m²» que sólo puede cortarse ENTRE datos: cada dato entero
 * y el separador pegado al dato anterior, así un renglón nunca empieza con «·».
 */
export function rentalTightList(
  parts: ReadonlyArray<string | false | null | undefined | 0>
): string {
  return parts
    .filter((part): part is string => typeof part === 'string' && part.length > 0)
    .map(rentalTight)
    .join('\u00A0· ')
}

/** La cotización con sus dos decimales y la coma o el punto del idioma: «40,12», «40.12». */
export function rentalRate(value: number, locale = 'es'): string {
  return new Intl.NumberFormat(rentalNumberLocale(locale), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

export function rentalDate(value: string | null | undefined, locale = 'es'): string | null {
  if (!value) return null
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return null
  return new Intl.DateTimeFormat(rentalNumberLocale(locale), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: /^\d{4}-\d{2}-\d{2}$/.test(value) ? 'UTC' : 'America/Montevideo',
  }).format(date)
}

/** Day, month and, unless the source only gives a day, the time: the directory's reading dates. */
export function rentalReadingDate(value: string, locale = 'es'): string | null {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return null
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value)
  return date.toLocaleString(dateLocale(locale), {
    hourCycle: 'h23',
    day: '2-digit',
    month: '2-digit',
    ...(dateOnly ? {} : { hour: '2-digit' as const, minute: '2-digit' as const }),
    timeZone: dateOnly ? 'UTC' : 'America/Montevideo',
  })
}

const TYPE_MESSAGES: Readonly<Record<string, string>> = {
  vivienda: 'homes',
  garaje: 'garage',
  apartamento: 'apartment',
  casa: 'house',
  habitacion: 'room',
  local: 'commercial',
  oficina: 'office',
  terreno: 'land',
}

/** The key of utils/rentalMessages.ts that names a property type of the directory. */
export function rentalTypeMessage(type: string): string {
  return TYPE_MESSAGES[type] || 'other'
}

/** Some feeds put the advert headline into the address field. Never repeat that as a street. */
export function rentalStreet(property: RentalPublicProperty): string {
  const address = property.address?.trim() || ''
  const compare = new Intl.Collator('es', { sensitivity: 'base', ignorePunctuation: true })
  const titles = [property.title, ...property.offers.map(offer => offer.title)]
  return titles.some(
    title =>
      compare.compare(address.replace(/\s+/g, ' '), title?.trim().replace(/\s+/g, ' ') || '') === 0
  )
    ? ''
    : address
}

/** Photos one property shows anywhere — card, viewer, page. Room for every portal's full gallery. */
export const RENTAL_PHOTO_LIMIT = 60
/** Photos that travel with each search result for its carousel; the rest are asked for on demand. */
export const RENTAL_CARD_PHOTO_PREVIEW = 8

/**
 * Every distinct photo of a property, in ONE order shared by the card carousel, the viewer and the
 * property page — so "photo 3" is the same photo in all three. The advert that matches the active
 * filters is the card's cover, so its photos come first.
 *
 * A TikTok, Instagram or Facebook photo is a signed URL that answers 403 once its signature runs
 * out (`photoUrlExpired`): on 2026-11-08, 18 of the 21 signed covers in the rental sitemap had,
 * and they still sat in the gallery, the JSON-LD and the image sitemap. Those are left out.
 * `keepExpired` is for the one reader that asks whether the advert PUBLISHED photos (the page's
 * quality gate), not whether our copy of the link still opens.
 */
export function rentalPhotos(
  property: Pick<RentalPublicProperty, 'offers' | 'matchingOffer'>,
  { now = Date.now(), keepExpired = false }: { now?: number; keepExpired?: boolean } = {}
) {
  const seen = new Set<string>()
  const matching = property.matchingOffer
  const offers = matching
    ? [matching, ...property.offers.filter(offer => offer.listingId !== matching.listingId)]
    : property.offers
  return offers.flatMap(offer => {
    const sourceUrl = rentalSavedSafeUrl(offer.url)
    if (!sourceUrl) return []
    return [offer.image, ...(offer.details?.images ?? [])].flatMap(image => {
      const url = rentalSavedSafeUrl(image)
      if (!url || seen.has(url) || seen.size >= RENTAL_PHOTO_LIMIT) return []
      if (!keepExpired && photoUrlExpired(url, now)) return []
      seen.add(url)
      return [
        { url, sourceUrl, source: offer.source, title: offer.title, listingId: offer.listingId },
      ]
    })
  })
}

/** What a search-result card carries for its carousel: its first photos and how many there are. */
export function rentalGalleryPreview(
  property: Pick<RentalPublicProperty, 'offers' | 'matchingOffer'>,
  limit = RENTAL_CARD_PHOTO_PREVIEW
): { photos: RentalCardPhoto[]; total: number } {
  const photos = rentalPhotos(property)
  return {
    photos: photos
      .slice(0, Math.max(0, limit))
      .map(photo => ({ url: photo.url, listingId: photo.listingId })),
    total: photos.length,
  }
}

/**
 * The photos a card can show before anything else is asked for, each credited to the advert it
 * came from: the card's own preview when the list sent one, else every advert's cover.
 *
 * An EMPTY preview is the search's own answer (no photo it could show, expired signatures
 * included) and travels in the payload, so it is kept as is: re-reading the covers here would
 * measure the signatures again against each side's clock, and a phone whose clock runs behind
 * would hydrate a photo the server never rendered.
 */
export function rentalCardPhotoRefs(item: RentalListItem): PropertyPhotoRef[] {
  if (!item.galleryPreview) return rentalPhotoRefs(item)
  const offers = item.matchingOffer ? [item.matchingOffer, ...item.offers] : item.offers
  return item.galleryPreview.flatMap(photo => {
    const offer = offers.find(row => row.listingId === photo.listingId)
    const url = rentalSavedSafeUrl(photo.url)
    const sourceUrl = rentalSavedSafeUrl(offer?.url)
    if (!offer || !url || !sourceUrl) return []
    return [{ url, sourceName: RENTAL_SOURCE_LABEL[offer.source], sourceUrl }]
  })
}

export function rentalHasLocation(property: RentalPublicProperty): boolean {
  return (
    typeof property.latitude === 'number' &&
    Number.isFinite(property.latitude) &&
    property.latitude >= -35.5 &&
    property.latitude <= -30 &&
    typeof property.longitude === 'number' &&
    Number.isFinite(property.longitude) &&
    property.longitude >= -58.6 &&
    property.longitude <= -53
  )
}

/** Only directory URLs from this site survive a browser-storage round trip. */
export function rentalReturnPath(input: unknown): string | null {
  if (typeof input !== 'string' || input.length > 4096 || !input.startsWith('/')) return null
  try {
    const url = new URL(input, 'https://cambio-uruguay.com')
    if (
      url.origin !== 'https://cambio-uruguay.com' ||
      !/^\/(?:(?:en\/|pt\/)?alquileres-uruguay|alquileres-uruguay\/[a-z0-9-]+)$/.test(url.pathname)
    )
      return null
    const raw = Object.fromEntries(url.searchParams)
    const params = {
      ...rentalQueryToParams(normalizeRentalQuery(raw)),
      // Los filtros propios de /alquileres-uruguay/alquilados.
      ...(url.pathname.endsWith('/alquilados') && closedScopeParams(closedScopeOf(raw))),
    }
    // The directory keeps its reference point out of the URL (utils/rentalReference.ts), so this
    // path never has one, and without one normalizeRentalQuery reads `sort=distancia` as
    // the default order. The way back keeps the order; the point comes back from the tab's session.
    if (url.searchParams.get('sort') === 'distancia') params.sort = 'distancia'
    if (url.searchParams.get('view') === 'mapa') params.view = 'mapa'
    const query = new URLSearchParams(params).toString()
    return `${url.pathname}${query ? `?${query}` : ''}#rental-results`
  } catch {
    return null
  }
}

export function rememberRentalSearch(path: string): void {
  const safe = rentalReturnPath(path)
  if (!safe || typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(RENTAL_RETURN_STORAGE, safe)
  } catch {
    /* Navigation still works without storage. */
  }
}

/** Recalculate from original amounts; a stored UYU conversion may use an older exchange rate. */
export function rentalAmountUyu(
  value: number,
  currency: RentalCurrency,
  usdUyu: number
): number | null {
  if (!Number.isFinite(value) || value < 0) return null
  if (currency === 'UYU') return value
  return usdUyu > 0 && Number.isFinite(usdUyu) ? value * usdUyu : null
}

export function rentalBudget(
  offer: RentalOffer,
  usdUyu: number,
  extra: {
    expenses: number | null
    services: number | null
    entry: number | null
    budget: number | null
  }
) {
  const rent = rentalAmountUyu(offer.price, offer.currency, usdUyu)
  const publishedExpenses =
    offer.commonExpenses === 0
      ? 0
      : offer.commonExpenses !== null && offer.commonExpensesCurrency
        ? rentalAmountUyu(offer.commonExpenses, offer.commonExpensesCurrency, usdUyu)
        : null
  const valid = (value: number | null) =>
    value !== null && Number.isFinite(value) && value >= 0 && value <= 10_000_000
  const expenses = publishedExpenses ?? (valid(extra.expenses) ? extra.expenses : null)
  const monthly =
    rent !== null && expenses !== null
      ? rent + expenses + (valid(extra.services) ? extra.services! : 0)
      : null
  return {
    monthly,
    firstMonth: monthly !== null && valid(extra.entry) ? monthly + extra.entry! : null,
    remaining: monthly !== null && valid(extra.budget) ? extra.budget! - monthly : null,
    estimatedExpenses: publishedExpenses === null && expenses !== null,
  }
}

/** Las fotos de una propiedad tal como las espera el visor, con el portal de cada una. */
export function rentalPhotoRefs(property: RentalPublicProperty): PropertyPhotoRef[] {
  return rentalPhotos(property).map(photo => ({
    url: photo.url,
    sourceName: RENTAL_SOURCE_LABEL[photo.source],
    sourceUrl: photo.sourceUrl,
  }))
}
