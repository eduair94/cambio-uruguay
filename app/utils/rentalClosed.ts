// Los alquileres que ya no se ofrecen (docs/app/AVISOS_VENDIDOS.md), leídos con el mismo buscador.
import type { RentalOffer, RentalPublicProperty } from './rentals'

/**
 * Una copia guarda el último día en que se vio el aviso, y el directorio sólo muestra los avisos
 * vistos hace poco: con esta ventana entran todos.
 */
export const RENTAL_CLOSED_STALE_DAYS = 3650
/** Los órdenes que hablan de lo que se ofrece hoy: el veredicto de precio y la baja reciente. */
export const RENTAL_CLOSED_SORTS_OUT: readonly string[] = ['oportunidad', 'baja']

/** Los filtros que miran la última semana de la oferta: acá el aviso ya se fue. */
export const RENTAL_CLOSED_FIELDS_OUT: readonly string[] = ['priceDropped', 'sinceDays']

/** El pedido sin lo que sólo tiene sentido en un aviso publicado hoy. PURA. */
export function rentalClosedRaw(raw: Record<string, unknown>): Record<string, unknown> {
  const {
    dias: _dias,
    sinceDays: _sinceDays,
    bajo: _bajo,
    priceDropped: _priceDropped,
    availability: _availability,
    availabilityRevision: _revision,
    sort,
    ...rest
  } = raw
  const kept = typeof sort === 'string' && sort && !RENTAL_CLOSED_SORTS_OUT.includes(sort)
  return { ...rest, sort: kept ? sort : 'recientes' }
}

const withoutAdvert = (offer: RentalOffer): RentalOffer => ({
  ...offer,
  image: null,
  url: '',
  ...(offer.details && { details: { ...offer.details, description: '', images: [] } }),
})

/** Un aviso que se retiró: queda qué pedía y qué pasó, sin sus fotos, su texto ni su enlace. PURA. */
export function withoutRentalAdvert<T extends RentalPublicProperty>(property: T): T {
  return {
    ...property,
    offers: property.offers.map(withoutAdvert),
    ...(property.matchingOffer && { matchingOffer: withoutAdvert(property.matchingOffer) }),
    ...('galleryPreview' in property && { galleryPreview: [], photoCount: 0 }),
  }
}
