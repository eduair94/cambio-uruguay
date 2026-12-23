// Las lecturas de Mongo del teléfono de una vivienda: la vivienda vigente, sus documentos de
// `propertycontacts` (una consulta por el índice `propertyKey_1`, que crea el job de contactos), los
// de sus avisos de Marketplace (`advertcontacts`, por id) y las bajas. La frontera pública es
// server/utils/propertyContacts.ts.
import { RENTAL_STALE_DAYS, rentalValidKey } from '../../utils/rentals'
import { propertySaleValidKey } from '../../utils/propertySales'
import { propertySalesVisibleFilter } from '../../utils/propertySalesQuery'
import type { PropertyContactOperation, PublicPropertyContact } from '../../utils/propertyContact'
import { PropertyContactModel } from '../models/PropertyContact'
import { PropertySaleCatalogModel } from '../models/PropertySaleCatalog'
import { RentalListingModel } from '../models/RentalListing'
import { loadAdvertContactRows, onlyAvailableAdverts } from './advertContactStore'
import { ADVERT_TEXT_ORIGIN } from './advertContacts'
import { uyContactPhoneValid } from './carContacts'
import { loadOptedOutPhones } from './contactOptOut'
import {
  publicPropertyContact,
  rentalContactListing,
  saleContactListing,
  type PropertyContactListing,
} from './propertyContacts'

export const propertyContactKeyValid = (operation: PropertyContactOperation, key: string) =>
  operation === 'rent' ? rentalValidKey(key) : propertySaleValidKey(key)

/** La fecha de corte de un aviso de alquiler vigente, la misma que usa la ficha. */
const rentalCutoff = (now: Date) =>
  new Date(now.getTime() - RENTAL_STALE_DAYS * 86_400_000).toISOString().slice(0, 10)

/** La vivienda como la sirve el sitio hoy, o `null` si ya no se publica. */
export async function loadPropertyContactListing(
  operation: PropertyContactOperation,
  key: string,
  now = new Date()
): Promise<PropertyContactListing | null> {
  if (operation === 'rent') {
    const cutoff = rentalCutoff(now)
    const row = await RentalListingModel.findOne({ key, lastSeen: { $gte: cutoff } })
      .select({
        _id: 0,
        key: 1,
        'offers.listingId': 1,
        'offers.url': 1,
        'offers.lastSeen': 1,
      })
      .maxTimeMS(3_000)
      .lean<{
        key: string
        offers?: { listingId?: unknown; url?: unknown; lastSeen?: unknown }[]
      }>()
    if (!row) return null
    return rentalContactListing(
      row.key,
      (row.offers ?? []).filter(offer => String(offer?.lastSeen ?? '') >= cutoff)
    )
  }
  const row = await PropertySaleCatalogModel.findOne({ ...propertySalesVisibleFilter(), key })
    .select({ _id: 0, key: 1, id: 1, listingId: 1, url: 1 })
    .maxTimeMS(3_000)
    .lean<{ key: string; id?: unknown; listingId?: unknown; url?: unknown }>()
  return row ? saleContactListing(row) : null
}

/** Los avisos de alquiler de Marketplace van en `offers[].listingId` como `facebook:<id>`. */
const FACEBOOK_OFFER = /^facebook:(\d{6,20})$/

/**
 * El teléfono que el vendedor escribió en su aviso de Marketplace, con la forma de un documento de
 * `propertycontacts` (uno por número), así pasa por la misma frontera que los demás portales.
 */
async function loadFacebookContactDocs(
  listing: PropertyContactListing
): Promise<Record<string, unknown>[]> {
  const listingIds = new Map<string, string>()
  for (const offer of listing.offers) {
    const id = FACEBOOK_OFFER.exec(offer.listingId)?.[1]
    if (id) listingIds.set(`fb:${id}`, offer.listingId)
  }
  const rows = await onlyAvailableAdverts(await loadAdvertContactRows([...listingIds.keys()]))
  return rows.flatMap(row =>
    row.phones.map(phone => ({
      listingId: listingIds.get(row.advertId),
      propertyKey: listing.propertyKey,
      operation: listing.operation,
      phone,
      origin: ADVERT_TEXT_ORIGIN,
      agency: null,
      observedAt: row.observedAt,
    }))
  )
}

/** Los documentos de la vivienda, crudos: la baja también los necesita. */
export async function loadPropertyContactDocs(
  listing: PropertyContactListing
): Promise<Record<string, unknown>[]> {
  const [portal, facebook] = await Promise.all([
    loadPortalContactDocs(listing),
    loadFacebookContactDocs(listing),
  ])
  return [...portal, ...facebook]
}

async function loadPortalContactDocs(
  listing: PropertyContactListing
): Promise<Record<string, unknown>[]> {
  return PropertyContactModel.find({
    propertyKey: listing.propertyKey,
    operation: listing.operation,
  })
    .select({
      _id: 0,
      listingId: 1,
      propertyKey: 1,
      operation: 1,
      phone: 1,
      origin: 1,
      agency: 1,
      observedAt: 1,
    })
    .limit(20)
    .maxTimeMS(3_000)
    .lean<Record<string, unknown>[]>()
}

/** Los números de la vivienda listos para mostrar, o `null`. */
export async function findPropertyContact(
  listing: PropertyContactListing | null,
  now = new Date()
): Promise<PublicPropertyContact | null> {
  if (!listing?.offers.length) return null
  const docs = await loadPropertyContactDocs(listing)
  const values = [...new Set(docs.map(doc => String(doc.phone ?? '')).filter(uyContactPhoneValid))]
  if (!values.length) return null
  const optedOut = await loadOptedOutPhones(values)
  return publicPropertyContact(docs, listing, { now, optedOut })
}

/**
 * Para las fichas: ¿hay un número que mostrar? Opcional por diseño: si la lectura falla, la ficha
 * sale igual, sin el botón.
 */
export async function propertyHasContact(listing: PropertyContactListing | null): Promise<boolean> {
  try {
    return !!(await findPropertyContact(listing))
  } catch (error) {
    console.error('[property-contact] availability skipped', error)
    return false
  }
}
