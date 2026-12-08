/**
 * Inventory and matching for `listing-watch` («Avisarme si se vende»). The inventory is every
 * Facebook advert the job `currency-fb-photos` saw sold or reserved (APP DB `fbitemphotos`), one id
 * per change of state, so the engine's own ledger, baseline and outbox do the rest: a sale already
 * recorded when someone starts following is part of the silent boundary, and only a later one is
 * news. Matching needs no database: the watch itself carries what the notice shows.
 */
import mongoose from 'mongoose'
import { FACEBOOK_STATE_LABELS } from '../../utils/facebookItem'
import {
  LISTING_WATCH_FEEDS,
  LISTING_WATCH_STATES,
  listingWatchEventId,
  parseListingWatchEventId,
  type ListingWatchState,
} from '../../utils/listingWatch'
import type {
  RentalAlertCandidate,
  RentalAlertFilters,
  RentalAlertMoney,
} from '../../utils/rentalAlerts'
import { connectDb } from './db'
import type { RentalAlertInventory } from './rentalAlertMatching'

/**
 * Only changes of the last 30 days: the inventory stays small, and nothing is lost by it, because a
 * change older than that was already observed (or predates every watch, which is the boundary).
 */
const WINDOW_DAYS = 30
const MAX_TIME_MS = 15_000
const SINCE = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/

export async function readListingWatchInventory(
  now = Date.now(),
  guard: () => Promise<void> = async () => {}
): Promise<RentalAlertInventory> {
  await connectDb()
  const collection = mongoose.connection.db?.collection('fbitemphotos')
  if (!collection) throw new Error('listing-watch inventory is unavailable')
  await guard()
  const from = new Date(now - WINDOW_DAYS * 86_400_000).toISOString()
  // `stateSince` is an ISO string, so the string comparison is the chronological one.
  const docs = await collection
    .find(
      { state: { $in: [...LISTING_WATCH_STATES] }, stateSince: { $gte: from } },
      { projection: { _id: 0, id: 1, state: 1, stateSince: 1 }, maxTimeMS: MAX_TIME_MS }
    )
    .toArray()
  const ids = new Set<string>()
  let latest = from
  for (const doc of docs) {
    const state = doc.state as ListingWatchState
    if (typeof doc.id !== 'string' || !LISTING_WATCH_STATES.includes(state)) continue
    if (typeof doc.stateSince !== 'string' || !SINCE.test(doc.stateSince)) continue
    const id = listingWatchEventId(doc.id, state, doc.stateSince)
    if (!parseListingWatchEventId(id)) continue
    ids.add(id)
    if (doc.stateSince > latest) latest = doc.stateSince
  }
  // An empty list is an answer (nothing sold lately), not an outage: the read itself would throw.
  return { ids: [...ids].sort(), algorithm: 'listing-watch-v1', sourceVersion: latest }
}

/** One card per event of the watched advert; every other advert's events are someone else's. */
export function matchListingWatchCandidates(
  filters: RentalAlertFilters,
  ids: string[]
): RentalAlertCandidate[] {
  const path = LISTING_WATCH_FEEDS[filters.feed ?? '']
  if (!path || !filters.item) return []
  const result: RentalAlertCandidate[] = []
  for (const id of ids) {
    const event = parseListingWatchEventId(id)
    if (!event || event.item !== filters.item) continue
    result.push({
      id,
      propertyKey: event.item,
      title: filters.title || 'Aviso de Facebook Marketplace',
      url: path,
      // The price when the person started following it; '' reads as unknown in the notice.
      price: {
        amount: Number(filters.amount),
        currency: filters.currency as RentalAlertMoney['currency'],
      },
      expenses: null,
      department: '',
      neighborhood: '',
      bedrooms: null,
      image: filters.picture || null,
      facts: [FACEBOOK_STATE_LABELS.es[event.state]],
      watchState: event.state,
    })
  }
  return result
}
