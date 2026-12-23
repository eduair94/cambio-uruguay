/**
 * Inventory and matching for `lead-search`, the lead desks' saved search (utils/leadAlerts.ts). The
 * inventory is every contact the desks can show today: property contacts seen in the last 30 days,
 * car contacts within their freshness window (both with their Marketplace adverts, facebookLeads.ts)
 * and the product contacts stored (their job drops the expired ones), one id per advert
 * (`v:<listingId>`, `a:<key>`, `p:<advertId>`).
 * The engine's ledger and baseline do the rest: what was there when the search was saved is the
 * silent boundary, and a contact seen for the first time afterwards is news. Matching runs the
 * desk's own pipeline restricted to those ids, so the email and the desk can never disagree.
 */
import { CAR_CONTACT_FRESH_DAYS } from '../../utils/propertyLeads'
import type { CarLeadRow, LeadRow, LeadVertical, ProductLeadRow } from '../../utils/propertyLeads'
import {
  isLeadVertical,
  leadAlertEventId,
  leadAlertSearchUrl,
  parseLeadAlertEventId,
} from '../../utils/leadAlerts'
import type { RentalAlertCandidate, RentalAlertFilters } from '../../utils/rentalAlerts'
import { AdvertContactModel } from '../models/AdvertContact'
import { CarContactModel } from '../models/CarContact'
import { PropertyContactModel } from '../models/PropertyContact'
import { carLeadOriginFilter, carLeadPipeline, carLeadQueryFrom } from './carLeadQuery'
import { connectDb } from './db'
import { facebookLeadInventory } from './facebookLeads'
import { productLeadPipeline, productLeadQueryFrom, productLeadScope } from './productLeadQuery'
import { leadPipeline, leadQueryFrom } from './propertyLeadQuery'
import type { RentalAlertInventory } from './rentalAlertMatching'

const PROPERTY_WINDOW_DAYS = 30
/**
 * Raise it when a desk starts showing contacts it already had: the engine then takes the inventory as
 * the new silent boundary instead of mailing all of them as news (v2: Marketplace cars and rentals).
 */
const INVENTORY_VERSION = 'lead-search-v2'
const MAX_TIME_MS = 20_000
/** One email shows ten cards; the rest is behind the desk link. Matching more is wasted work. */
const MATCH_MAX = 200

export async function readLeadAlertInventory(
  now = Date.now(),
  guard: () => Promise<void> = async () => {}
): Promise<RentalAlertInventory> {
  await connectDb()
  await guard()
  const propertyFrom = new Date(now - PROPERTY_WINDOW_DAYS * 86_400_000).toISOString()
  const carFrom = new Date(now - CAR_CONTACT_FRESH_DAYS * 86_400_000).toISOString()
  // `observedAt` is an ISO string, so the string comparison is the chronological one.
  const [properties, cars, products, facebookRentals, facebookCars] = await Promise.all([
    PropertyContactModel.find(
      { observedAt: { $gte: propertyFrom } },
      { _id: 0, listingId: 1, observedAt: 1 }
    )
      .maxTimeMS(MAX_TIME_MS)
      .lean(),
    CarContactModel.find(
      { observedAt: { $gte: carFrom }, origin: carLeadOriginFilter() },
      { _id: 0, key: 1, observedAt: 1 }
    )
      .maxTimeMS(MAX_TIME_MS)
      .lean(),
    AdvertContactModel.find(productLeadScope(), { _id: 0, advertId: 1, observedAt: 1 })
      .maxTimeMS(MAX_TIME_MS)
      .lean(),
    facebookLeadInventory('alquileres', propertyFrom, MAX_TIME_MS),
    facebookLeadInventory('autos', carFrom, MAX_TIME_MS),
  ])
  const ids = new Set<string>()
  let latest = ''
  const add = (vertical: LeadVertical, id: unknown, observedAt: unknown) => {
    if (typeof id !== 'string' || !id) return
    ids.add(leadAlertEventId(vertical, id))
    if (typeof observedAt === 'string' && observedAt > latest) latest = observedAt
  }
  for (const doc of properties) add('viviendas', doc.listingId, doc.observedAt)
  for (const doc of cars) add('autos', doc.key, doc.observedAt)
  for (const lead of facebookRentals) add('viviendas', lead.id, lead.observedAt)
  for (const lead of facebookCars) add('autos', lead.id, lead.observedAt)
  for (const doc of products) add('productos', doc.advertId, doc.observedAt)
  // An empty list is an answer (nothing in the desks), not an outage: the reads themselves throw.
  return {
    ids: [...ids].sort(),
    algorithm: INVENTORY_VERSION,
    sourceVersion: latest || propertyFrom,
  }
}

const clean = (value: unknown) => (typeof value === 'string' ? value.trim() : '')
const money = (amount: unknown, currency: unknown) => ({
  amount: Number.isFinite(Number(amount)) && Number(amount) > 0 ? Number(amount) : 0,
  currency: (currency === 'USD' ? 'USD' : 'UYU') as 'UYU' | 'USD',
})

export function propertyLeadCandidate(row: LeadRow, url: string): RentalAlertCandidate {
  const operation = row.operation === 'sale' ? 'Venta' : 'Alquiler'
  const rooms =
    Number.isFinite(row.bedrooms) && row.bedrooms !== null ? `${row.bedrooms} dorm.` : ''
  return {
    id: leadAlertEventId('viviendas', row.listingId),
    propertyKey: leadAlertEventId('viviendas', row.listingId),
    title: clean(row.title) || 'Aviso de vivienda',
    url,
    price: money(row.price, row.currency),
    expenses: null,
    department: clean(row.department),
    neighborhood: clean(row.neighborhood),
    bedrooms: row.bedrooms ?? null,
    image: null,
    facts: [
      operation,
      clean(row.propertyType),
      rooms,
      clean(row.neighborhood),
      clean(row.department),
    ].filter(Boolean),
    link: clean(row.url) || undefined,
    lead: {
      phone: row.phone,
      advertiser: clean(row.agency) || null,
      whatsapp: row.whatsapp ?? null,
    },
  }
}

export function carLeadCandidate(
  row: CarLeadRow & { key?: string },
  url: string
): RentalAlertCandidate {
  // The car pipeline projects the catalogue `key` (the advert id the inventory uses).
  const id = leadAlertEventId('autos', clean(row.key) || row.listingId)
  return {
    id,
    propertyKey: id,
    title: clean(row.title) || [row.brand, row.model].filter(Boolean).join(' ') || 'Aviso de auto',
    url,
    price: money(row.price, row.currency),
    expenses: null,
    department: clean(row.department),
    neighborhood: clean(row.neighborhood),
    bedrooms: null,
    image: null,
    facts: [
      row.year ? String(row.year) : '',
      row.km !== null && Number.isFinite(row.km) ? `${row.km.toLocaleString('es-UY')} km` : '',
      clean(row.department),
      clean(row.sourceName),
    ].filter(Boolean),
    link: clean(row.url) || undefined,
    lead: {
      phone: row.phone,
      advertiser: clean(row.dealerName) || null,
      whatsapp: row.whatsapp ?? null,
    },
  }
}

export function productLeadCandidate(row: ProductLeadRow, url: string): RentalAlertCandidate {
  const id = leadAlertEventId('productos', row.id)
  return {
    id,
    propertyKey: id,
    title: clean(row.title) || clean(row.categoryLabel) || 'Aviso',
    url,
    price: money(row.price, row.currency),
    expenses: null,
    department: clean(row.department),
    neighborhood: '',
    bedrooms: null,
    image: null,
    facts: [
      clean(row.categoryLabel),
      row.condition === 'new' ? 'Nuevo' : row.condition === 'used' ? 'Usado' : '',
      clean(row.department),
    ].filter(Boolean),
    link: clean(row.url) || undefined,
    lead: { phone: row.phone, advertiser: null, whatsapp: row.whatsapp ?? null },
  }
}

/** The desk's own pipeline over these ids; ids of another desk are someone else's search. */
export async function matchLeadAlertCandidates(
  filters: RentalAlertFilters,
  ids: string[]
): Promise<RentalAlertCandidate[]> {
  const vertical = filters.vertical
  if (!isLeadVertical(vertical)) return []
  const own = ids
    .map(parseLeadAlertEventId)
    .filter(parsed => parsed?.vertical === vertical)
    .map(parsed => parsed!.id)
  if (!own.length) return []
  await connectDb()
  const url = leadAlertSearchUrl(filters)
  if (vertical === 'autos') {
    const [result] = await CarContactModel.aggregate<{ rows: CarLeadRow[] }>(
      carLeadPipeline(carLeadQueryFrom(filters), null, MATCH_MAX, own)
    ).exec()
    return (result?.rows ?? []).map(row => carLeadCandidate(row, url))
  }
  if (vertical === 'productos') {
    const [result] = await AdvertContactModel.aggregate<{ rows: ProductLeadRow[] }>(
      productLeadPipeline(productLeadQueryFrom(filters), null, MATCH_MAX, own) as any[]
    ).exec()
    return (result?.rows ?? []).map(row => productLeadCandidate(row, url))
  }
  const [result] = await PropertyContactModel.aggregate<{ rows: LeadRow[] }>(
    leadPipeline(leadQueryFrom(filters), null, MATCH_MAX, own)
  ).exec()
  return (result?.rows ?? []).map(row => propertyLeadCandidate(row, url))
}
