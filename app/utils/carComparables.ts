import { carSameYearQuery } from './carRivals'
import { CARS_PATH, CAR_SOURCE_RULES, carPath, carSafePermalink, formatCarKm } from './cars'
import type { PublicCarListing, PublicCarOpportunityItem } from './carsPublic'
import type {
  ComparablesDirectory,
  ComparablesGroup,
  ComparablesSource,
} from './listingComparables'

/** Los autos iguales contra los que se midió una oportunidad; null si el aviso no es una. */
export function carComparablesSource(
  car: Pick<PublicCarListing, 'key' | 'opportunity'>
): ComparablesSource | null {
  return car.opportunity
    ? {
        from: `/api/cars/comparables?aviso=${encodeURIComponent(car.key)}`,
        count: car.opportunity.n,
      }
    : null
}

/** «Ver todos»: los del mismo modelo y año, sin acotar versión ni kilómetros. */
export const carGroupDirectory = (
  car: Pick<PublicCarListing, 'brandSlug' | 'marketSlug' | 'year'>
): ComparablesDirectory => ({ path: CARS_PATH, query: carSameYearQuery(car) })

/**
 * La muestra de la oportunidad como la lee el popup. `listed` son las filas del catálogo de hoy: dan
 * la foto, el lugar y el precio en la moneda del aviso, que la muestra guarda sólo en dólares.
 */
export function carComparablesGroup(
  item: Pick<PublicCarOpportunityItem, 'subject' | 'sample' | 'comparables'>,
  listed: ReadonlyMap<string, PublicCarListing>
): ComparablesGroup {
  const { subject, sample } = item
  return {
    id: subject.key,
    label: `${subject.brand} ${subject.model} ${subject.year}`,
    medianUsd: sample.median,
    n: item.comparables.length,
    items: [...item.comparables]
      .sort((a, b) => a.priceUsd - b.priceUsd || a.key.localeCompare(b.key))
      .map(peer => {
        const row = listed.get(peer.key)
        return {
          id: peer.key,
          title: peer.title,
          image: row?.picture ?? null,
          price: row?.price ?? peer.priceUsd,
          currency: row?.currency ?? 'USD',
          priceUsd: row?.priceUsd ?? peer.priceUsd,
          facts: [peer.year, formatCarKm(peer.km), peer.trim, row?.department]
            .filter(Boolean)
            .join(' · '),
          sourceName: peer.sourceName || CAR_SOURCE_RULES[peer.source].name,
          to: row ? carPath(peer.key) : null,
          href: carSafePermalink(peer.source, peer.permalink) || null,
          publishedAt: null,
          lastSeen: peer.lastSeen,
          own: false,
        }
      }),
  }
}
