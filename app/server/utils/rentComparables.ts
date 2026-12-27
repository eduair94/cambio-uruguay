import { RentalListingModel } from '../models/RentalListing'
import type { RentComparable } from '../../utils/propertyRentability'
import { propertyCardPlace } from '../../utils/propertyCard'
import { RENTAL_STALE_DAYS, rentalValidKey } from '../../utils/rentals'

/** The most alike the job stored with the estimate (YIELD_POLICY.comparables). */
const LIMIT = 6

/** The stored pairs of a sale row: the rental advert and what it would ask with this home's features. */
export function storedComparables(row: unknown): { key: string; usd: number }[] {
  const list = (
    row as { rentability?: { annual?: { comparables?: unknown } | null } | null } | null
  )?.rentability?.annual?.comparables
  return (Array.isArray(list) ? list : [])
    .filter(
      (item): item is { key: string; usd: number } =>
        rentalValidKey(item?.key) && typeof item.usd === 'number' && item.usd > 0
    )
    .slice(0, LIMIT)
    .map(({ key, usd }) => ({ key, usd }))
}

const PROJECTION = {
  _id: 0,
  key: 1,
  title: 1,
  department: 1,
  neighborhood: 1,
  bedrooms: 1,
  area: 1,
  price: 1,
  currency: 1,
} as const

/** The rental adverts behind an estimate that are still published, the most alike first. */
export async function rentComparables(row: unknown): Promise<RentComparable[]> {
  const stored = storedComparables(row)
  if (!stored.length) return []
  // `lastSeen` is stored as a day.
  const since = new Date(Date.now() - RENTAL_STALE_DAYS * 86_400_000).toISOString().slice(0, 10)
  const rentals = await RentalListingModel.find({
    key: { $in: stored.map(item => item.key) },
    lastSeen: { $gte: since },
  })
    .select(PROJECTION)
    .maxTimeMS(3000)
    .lean()
  const byKey = new Map(rentals.map(rental => [rental.key, rental]))
  return stored.flatMap(({ key, usd }) => {
    const rental = byKey.get(key)
    if (!rental || !(rental.price > 0)) return []
    return [
      {
        key,
        title: String(rental.title ?? '').slice(0, 200),
        place: propertyCardPlace(rental.neighborhood, rental.department),
        bedrooms: rental.bedrooms ?? null,
        areaM2: rental.area ?? null,
        price: { amount: rental.price, currency: rental.currency === 'USD' ? 'USD' : 'UYU' },
        adjustedUsd: usd,
      },
    ]
  })
}
