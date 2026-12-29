// How many «socio fundador» spots are taken (utils/adFree.ts AD_FREE_FOUNDER). A spot is taken by
// the FIRST approved payment of a founder order, monthly or paid once, never by one opened and left:
// the counter the site shows moves only with real payments. A founder who cancels later keeps the
// spot taken (the spot was used; the price is what they lose).
//
// Counted per worker and remembered for a minute: the counter is read on every page that shows
// the offer, and a minute of lag is nothing next to a two-month offer. The checkout asks with
// `fresh` so a last spot is not sold twice by a stale read in the same worker (two workers can
// still both sell the last one: one founder more than announced, honoured, never one less).
import { AdFreeDonationModel } from '../models/AdFreeDonation'
import { AdFreeOrderModel } from '../models/AdFreeOrder'
import { founderOfferState, type FounderOfferState } from '../../utils/adFree'
import { connectDb } from './db'

export interface FounderStatus extends FounderOfferState {
  /** When the most recent founder joined (first charge), or null. */
  lastJoinedAt: string | null
}

const TTL_MS = 60_000
let cached: { at: number; taken: number; lastJoinedAt: Date | null } | null = null

async function countFounders(): Promise<{ taken: number; lastJoinedAt: Date | null }> {
  await connectDb()
  const orders = await AdFreeOrderModel.find({ founder: true }, { _id: 1 }).lean()
  if (!orders.length) return { taken: 0, lastJoinedAt: null }
  const joined = await AdFreeDonationModel.aggregate<{ _id: string; first: Date }>([
    {
      $match: {
        orderId: { $in: orders.map(o => o._id) },
        status: 'approved',
        approvedAt: { $ne: null },
      },
    },
    { $group: { _id: '$orderId', first: { $min: '$approvedAt' } } },
  ])
  let last: Date | null = null
  for (const j of joined) if (!last || j.first > last) last = j.first
  return { taken: joined.length, lastJoinedAt: last }
}

export async function founderStatus(opts: { fresh?: boolean } = {}): Promise<FounderStatus> {
  const now = Date.now()
  if (opts.fresh || !cached || now - cached.at > TTL_MS) {
    cached = { at: now, ...(await countFounders()) }
  }
  return {
    ...founderOfferState(now, cached.taken),
    lastJoinedAt: cached.lastJoinedAt ? cached.lastJoinedAt.toISOString() : null,
  }
}

/** A new founder was just charged: the next read counts again. */
export function forgetFounderCount() {
  cached = null
}
