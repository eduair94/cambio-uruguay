// La frontera pública del teléfono de UNA vivienda. Se rearma campo por campo y se revalida todo
// —que el aviso siga publicado en la vivienda, el número, la URL de procedencia, la antigüedad y las
// bajas— sin confiar en lo que quedó en `propertycontacts`. El mismo modelo que autos
// (server/utils/carContacts.ts); política en docs/app/PROPERTY_ADVERTISERS.md.
import type {
  PropertyContactOperation,
  PublicPropertyContact,
  PublicPropertyContactSource,
} from '../../utils/propertyContact'
import { carContactHash, publicContactPhone, uyContactPhoneValid } from './carContacts'

/**
 * Igual que PROPERTY_CONTACT_MAX_AGE_DAYS de classes/propertycontacts/store.ts (un test compara
 * las dos): el job poda el número a los 30 días de la lectura, y la mesa muestra lo que queda.
 */
export const PROPERTY_CONTACT_MAX_AGE_DAYS = 30

/** La vivienda tal como la sirve el sitio HOY: sólo sus avisos vigentes y su URL pública. */
export interface PropertyContactListing {
  /** La key pública de la ficha (`rentallistings.key` o `propertysalecatalog.key`). */
  key: string
  operation: PropertyContactOperation
  /** Con qué la guarda `propertycontacts.propertyKey`: la key del alquiler, el `id` de la venta. */
  propertyKey: string
  offers: { listingId: string; url: string }[]
}

type Loose = Record<string, any>

const PORTALS: { name: string; host: RegExp; origins: ReadonlySet<string> }[] = [
  {
    name: 'InfoCasas',
    host: /(?:^|\.)infocasas\.com\.uy$/,
    origins: new Set(['ui_whatsapp', 'ui_call', 'page_json']),
  },
  {
    name: 'Mercado Libre',
    host: /(?:^|\.)mercadolibre\.com\.uy$/,
    origins: new Set(['ml_session']),
  },
  {
    // Lo que el vendedor escribió en su propio aviso (`advertcontacts`, propertyContactStore.ts).
    name: 'Facebook Marketplace',
    host: /^www\.facebook\.com$/,
    origins: new Set(['advert_text']),
  },
]

function portalOf(url: string): (typeof PORTALS)[number] | null {
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:') return null
    return PORTALS.find(portal => portal.host.test(parsed.hostname)) ?? null
  } catch {
    return null
  }
}

/** Una vivienda de alquiler ya leída (la ficha): sus avisos vigentes, sin otra consulta. */
export function rentalContactListing(
  key: string,
  offers: readonly { listingId?: unknown; url?: unknown }[]
): PropertyContactListing {
  return {
    key,
    operation: 'rent',
    propertyKey: key,
    offers: offers
      .filter(offer => typeof offer?.listingId === 'string' && typeof offer?.url === 'string')
      .map(offer => ({ listingId: offer.listingId as string, url: offer.url as string })),
  }
}

/** Un aviso de venta ya leído (la ficha). `propertycontacts` lo guarda por su `id`. */
export function saleContactListing(row: {
  key: string
  id?: unknown
  listingId?: unknown
  url?: unknown
}): PropertyContactListing | null {
  if (typeof row.id !== 'string' || !row.id) return null
  return {
    key: row.key,
    operation: 'sale',
    propertyKey: row.id,
    offers:
      typeof row.listingId === 'string' && typeof row.url === 'string'
        ? [{ listingId: row.listingId, url: row.url }]
        : [],
  }
}

/**
 * Los números de la vivienda, o `null` si no queda ninguno que se pueda mostrar. Un documento sólo
 * cuenta si su aviso sigue publicado en esta vivienda (por eso la URL es la del aviso vigente, no la
 * guardada), si el número lo dio el mismo portal del aviso, si tiene menos de 30 días y si su dueño
 * no pidió la baja.
 */
export function publicPropertyContact(
  docs: readonly Loose[],
  listing: PropertyContactListing | null,
  options: { now: Date; optedOut: ReadonlySet<string> }
): PublicPropertyContact | null {
  if (!listing) return null
  const offers = new Map<string, { url: string; portal: (typeof PORTALS)[number] }>()
  for (const offer of listing.offers) {
    const portal = typeof offer?.url === 'string' ? portalOf(offer.url) : null
    if (portal && typeof offer.listingId === 'string' && offer.listingId)
      offers.set(offer.listingId, { url: offer.url, portal })
  }
  const now = options.now.getTime()
  const accepted = docs
    .map(doc => ({ doc, observed: Date.parse(String(doc?.observedAt ?? '')) }))
    .filter(({ doc, observed }) => {
      if (!doc || doc.propertyKey !== listing.propertyKey || doc.operation !== listing.operation)
        return false
      if (!Number.isFinite(observed) || observed > now + 86_400_000) return false
      if (now - observed > PROPERTY_CONTACT_MAX_AGE_DAYS * 86_400_000) return false
      const offer = offers.get(String(doc.listingId ?? ''))
      return !!offer && offer.portal.origins.has(String(doc.origin))
    })
    .sort((a, b) => b.observed - a.observed)

  const phones = new Map<string, PublicPropertyContact['phones'][number]>()
  const sources = new Map<string, PublicPropertyContactSource>()
  let agency: string | null = null
  for (const { doc, observed } of accepted) {
    const value = String(doc.phone ?? '')
    if (!uyContactPhoneValid(value) || options.optedOut.has(carContactHash(value))) continue
    if (phones.size >= 4 && !phones.has(value)) continue
    const offer = offers.get(String(doc.listingId))!
    if (!phones.has(value)) phones.set(value, publicContactPhone(value))
    if (!sources.has(offer.url))
      sources.set(offer.url, {
        url: offer.url,
        name: offer.portal.name,
        observedAt: new Date(observed).toISOString(),
      })
    if (!agency && typeof doc.agency === 'string' && doc.agency.trim())
      agency = doc.agency.trim().replace(/\s+/g, ' ').slice(0, 120)
  }
  if (!phones.size) return null
  return {
    key: listing.key,
    operation: listing.operation,
    phones: [...phones.values()],
    sources: [...sources.values()],
    agency,
  }
}
