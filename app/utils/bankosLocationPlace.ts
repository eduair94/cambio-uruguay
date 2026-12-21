// Lo que la página de UN local de /descuentos-con-tarjeta-uruguay sabe del lugar, además del
// descuento: su ficha de Google Maps, opiniones, horario, sitio, Instagram y lo que dice la ficha
// OFICIAL del emisor (dónde vale y su teléfono).
//
// Hasta el 21/12/2026 la página sólo tenía «Cómo llegar» (indicaciones hasta un punto) y no había
// forma de abrir el comercio en Google Maps para ver fotos, reseñas u horario. Ahora siempre hay un
// enlace: la ficha exacta cuando la fuente la trae (`maps.google.com/?cid=…`, 1.380 de los 5.044
// locales de Tengui) y, si no, una búsqueda del nombre en ese punto del mapa.
import { BANKOS_BANK_BY_ID } from './bankos'
import { instagramUrl, safeExternalUrl } from './bankosBrandDetail'
import {
  googleMapsLink,
  officialListingsOf,
  officialOriginOf,
  type DiscountReviews,
} from './discountCatalog'

export interface LocationOfficialListing {
  bankId: string
  bankName: string
  url: string
  /** Direcciones donde el emisor dice que vale el beneficio; vacío si no da ninguna. */
  places: string[]
  /** Departamentos donde dice que vale, cuando publica territorio y no direcciones. */
  departments: string[]
  /** El emisor remite a todos los locales del comercio. */
  chainWide: boolean
  phone: string | null
}

export interface LocationPlace {
  /** Siempre hay uno: la ficha del local o una búsqueda del nombre en el punto. */
  mapsUrl: string
  /** `listing` = la ficha exacta del local; `search` = buscar el nombre ahí. */
  mapsKind: 'listing' | 'search'
  reviews: DiscountReviews | null
  hours: string | null
  website: string | null
  instagram: string | null
  /** La descripción de la fuente del catálogo (corta: «Restaurante», «Tienda de repuestos…»). */
  description: string | null
  official: LocationOfficialListing[]
  /** El local lo publica la ficha oficial de este emisor (ninguna otra fuente lo tenía). */
  publishedBy: { bankName: string; url: string } | null
}

/** Buscar el comercio por su nombre con el mapa centrado en su punto: abre su ficha si Google la tiene. */
export function googleMapsSearchUrl(name: string, lat: number, lng: number): string {
  const query = encodeURIComponent(name.trim() || 'comercio')
  return `https://www.google.com/maps/search/${query}/@${lat.toFixed(6)},${lng.toFixed(6)},17z`
}

const str = (value: unknown, max = 600): string | null =>
  typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : null

function reviewsFrom(raw: unknown): DiscountReviews | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as { rating?: unknown; count?: unknown }
  const rating = typeof r.rating === 'number' && r.rating > 0 && r.rating <= 5 ? r.rating : null
  const count =
    typeof r.count === 'number' && Number.isInteger(r.count) && r.count > 0 ? r.count : 0
  return rating !== null && count > 0 ? { rating, count } : null
}

export interface LocationPlaceInput {
  name: string
  lat: number
  lng: number
  point: { mapsUrl?: unknown; reviews?: unknown; hours?: unknown; official?: unknown }
  brand?: {
    website?: unknown
    instagram?: unknown
    description?: unknown
    officialListings?: unknown
  } | null
}

const bankName = (bankId: string) => BANKOS_BANK_BY_ID[bankId]?.name ?? bankId

export function buildLocationPlace(input: LocationPlaceInput): LocationPlace {
  const listing = googleMapsLink(input.point.mapsUrl)
  const origin = officialOriginOf(input.point.official)
  return {
    mapsUrl: listing ?? googleMapsSearchUrl(input.name, input.lat, input.lng),
    mapsKind: listing ? 'listing' : 'search',
    reviews: reviewsFrom(input.point.reviews),
    hours: str(input.point.hours, 300),
    website: safeExternalUrl(str(input.brand?.website, 300)),
    instagram: instagramUrl(str(input.brand?.instagram, 300)),
    description: str(input.brand?.description),
    official: officialListingsOf(input.brand?.officialListings).map(l => ({
      ...l,
      bankName: bankName(l.bankId),
    })),
    publishedBy: origin ? { bankName: bankName(origin.bankId), url: origin.url } : null,
  }
}

/**
 * La línea bajo el título de la ficha del local: cuántos locales tiene la marca en el mapa. Con uno
 * solo decía «Uno de el único local de Farmacia Mafelugus…» (21/12/2026).
 */
export function brandLocationsLine(brandLocations: number, brandName: string): string {
  return brandLocations <= 1
    ? `Es el único local de ${brandName} en el mapa de descuentos con tarjeta.`
    : `Uno de los ${brandLocations.toLocaleString('es-UY')} locales de ${brandName} en el mapa de descuentos con tarjeta.`
}
