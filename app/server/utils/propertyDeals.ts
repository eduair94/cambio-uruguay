import type { PropertyDealMark } from '../../utils/propertyDealRank'
import type { OpportunityItem, OpportunityOperation } from '../../utils/propertyOpportunities'
import { opportunityPrimaryMetric } from '../../utils/propertyOpportunityPresentation'
import {
  compareOpportunityEvidence,
  freshOpportunityItems,
  type PropertyOpportunitySnapshot,
} from '../../utils/propertyOpportunityQuery'
import { loadPropertyOpportunities } from './propertyOpportunities'

/** One advert with a current verdict, and the price that verdict was computed on. */
export interface PropertyDeal extends PropertyDealMark {
  /** The advert, `<source>:<id>` for rentals and sales alike. */
  listingId: string
  price: { amount: number; currency: string }
}

export interface PropertyDeals {
  /** Catalogue rows with a verdict, best first: a rental's `key`, a sale advert's `id`. */
  order: readonly string[]
  byRow: ReadonlyMap<string, PropertyDeal>
}

const NO_DEALS: PropertyDeals = Object.freeze({ order: Object.freeze([]), byRow: new Map() })

const rowOf = ({ subject }: OpportunityItem) =>
  subject.operation === 'rent' ? subject.propertyKey : subject.id

/**
 * The same adverts, in the same order, as the opportunities page opens with: stronger evidence
 * first, then the larger conservative gap. A property with two verdicts keeps its best one.
 */
export function propertyDealsOf(
  snapshot: PropertyOpportunitySnapshot,
  now = Date.now()
): PropertyDeals {
  const byRow = new Map<string, PropertyDeal>()
  for (const item of freshOpportunityItems(snapshot, now).sort(compareOpportunityEvidence)) {
    const row = rowOf(item)
    const metric = opportunityPrimaryMetric(item)
    if (!row || byRow.has(row) || !metric || !(metric.gapPct > 0)) continue
    byRow.set(row, {
      pct: metric.gapPct,
      basis: metric.signal,
      n: item.analysis.distinctN,
      listingId: item.subject.listingId,
      price: item.subject.price,
    })
  }
  return { order: [...byRow.keys()], byRow }
}

/** Never fails a search: without the snapshot the directory falls back to its newest-first tail. */
export async function loadPropertyDeals(operation: OpportunityOperation): Promise<PropertyDeals> {
  try {
    const snapshot = await loadPropertyOpportunities(operation)
    return snapshot ? propertyDealsOf(snapshot) : NO_DEALS
  } catch (error) {
    console.warn(`[property-deals] ${operation} unavailable`, error)
    return NO_DEALS
  }
}

/**
 * The verdict a card may show: only while the advert still asks the price it was computed on. An
 * advert that changed price since keeps its place until the next hourly analysis, without a claim.
 */
export function propertyDealMark(
  deal: PropertyDeal | undefined,
  adverts: ReadonlyArray<{ listingId: string; price: number; currency: string }>
): PropertyDealMark | undefined {
  const current = adverts.some(
    advert =>
      advert.listingId === deal?.listingId &&
      advert.price === deal.price.amount &&
      advert.currency === deal.price.currency
  )
  return deal && current ? { pct: deal.pct, basis: deal.basis, n: deal.n } : undefined
}
