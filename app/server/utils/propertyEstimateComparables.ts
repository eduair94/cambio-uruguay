// The adverts behind an estimate, as cards. The job keeps their keys; one that is gone is left out.
import { PropertySaleCatalogModel } from '../models/PropertySaleCatalog'
import { RentalListingModel } from '../models/RentalListing'
import { propertyCardPlace } from '../../utils/propertyCard'
import type { PropertyEstimateComparable } from '../../utils/propertyEstimate'
import {
  propertySalePath,
  propertySaleValidKey,
  type PropertySaleSummary,
} from '../../utils/propertySales'
import { propertySalesVisibleFilter } from '../../utils/propertySalesQuery'
import { rentalPropertyPath } from '../../utils/rentalPresentation'
import { rentalSavedSafeUrl } from '../../utils/rentalSaved'
import { RENTAL_STALE_DAYS, rentalValidKey } from '../../utils/rentals'
import { propertySaleSummaryProjection, publicPropertySaleSummary } from './propertySalesPublic'

export interface StoredComparable {
  key: string
  usd: number
}
/** Two rows of the grid. */
const LIMIT = 8

export async function estimateComparables(
  operation: 'rent' | 'sale',
  stored: readonly StoredComparable[]
): Promise<PropertyEstimateComparable[]> {
  const valid = operation === 'rent' ? rentalValidKey : propertySaleValidKey
  const asked = stored.filter(item => valid(item.key) && item.usd > 0)
  if (!asked.length) return []
  const found = await propertyCards(
    operation,
    asked.map(item => item.key)
  )
  return asked
    .flatMap(({ key, usd }) => {
      const card = found.get(key)
      return card ? [{ ...card, key, usd }] : []
    })
    .slice(0, LIMIT)
}

type Card = Omit<PropertyEstimateComparable, 'key' | 'usd'>

/** Homes that are still published, by the key of their page. */
export const propertyCards = (
  operation: 'rent' | 'sale',
  keys: string[]
): Promise<Map<string, Card>> =>
  keys.length ? (operation === 'rent' ? rentals : sales)(keys) : Promise.resolve(new Map())

/** The photo belongs to the adverts of a home, not to the home. */
const firstPhoto = (offers: readonly { image?: unknown }[] | undefined): string | null =>
  (offers ?? []).map(offer => rentalSavedSafeUrl(offer.image)).find(Boolean) ?? null

async function rentals(keys: string[]): Promise<Map<string, Card>> {
  // `lastSeen` is stored as a day.
  const since = new Date(Date.now() - RENTAL_STALE_DAYS * 86_400_000).toISOString().slice(0, 10)
  const rows = await RentalListingModel.find({ key: { $in: keys }, lastSeen: { $gte: since } })
    .select({
      _id: 0,
      key: 1,
      title: 1,
      department: 1,
      neighborhood: 1,
      'offers.image': 1,
      bedrooms: 1,
      area: 1,
      price: 1,
      currency: 1,
    })
    .maxTimeMS(3_000)
    .lean()
  return new Map(
    rows
      .filter(row => row.price > 0)
      .map(row => [
        row.key,
        {
          path: rentalPropertyPath(row.key),
          title: String(row.title ?? '').slice(0, 200),
          place: propertyCardPlace(row.neighborhood, row.department),
          photo: firstPhoto(row.offers),
          bedrooms: row.bedrooms ?? null,
          areaM2: row.area ?? null,
          price: { amount: row.price, currency: row.currency === 'USD' ? 'USD' : 'UYU' },
        } satisfies Card,
      ])
  )
}

async function sales(keys: string[]): Promise<Map<string, Card>> {
  const rows = await PropertySaleCatalogModel.find({
    ...propertySalesVisibleFilter(),
    key: { $in: keys },
  })
    .select(propertySaleSummaryProjection)
    .maxTimeMS(3_000)
    .lean()
  const cards = new Map<string, Card>()
  for (const row of rows) {
    try {
      const item = publicPropertySaleSummary(row as PropertySaleSummary)
      cards.set(item.key, {
        path: propertySalePath(item.key),
        title: item.title,
        place: propertyCardPlace(item.neighborhood || item.locality, item.department),
        photo: item.image,
        bedrooms: item.bedrooms,
        areaM2: item.areas.built ?? item.areas.reported ?? item.areas.total,
        price: {
          amount: item.price.amount,
          currency: item.price.currency === 'UYU' ? 'UYU' : 'USD',
        },
      })
    } catch {
      // A row without a usable price is not a card.
    }
  }
  return cards
}
