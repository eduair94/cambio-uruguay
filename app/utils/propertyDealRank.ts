/**
 * «Mejor oportunidad» in the property directories: the homes /oportunidades-inmobiliarias-uruguay
 * has a verdict on go first. The verdicts live in their own snapshot
 * (server/utils/propertyDeals.ts), never in the catalogue rows.
 */

/** What a card says of its own verdict. */
export interface PropertyDealMark {
  /** Percent below the median of its comparables. */
  pct: number
  /** What is compared: the whole price, or the price per m². */
  basis: 'total_price' | 'price_per_m2'
  /** How many comparable homes the median is taken from. */
  n: number
}

/**
 * An aggregation expression with the place of a row in `best` (best first), to be sorted DESCENDING:
 * the best gets the highest number and a row outside the list gets -1, so it goes last.
 */
export function propertyDealRank(field: string, best: readonly string[]): Record<string, unknown> {
  return { $indexOfArray: [{ $literal: [...best].reverse() }, field] }
}
