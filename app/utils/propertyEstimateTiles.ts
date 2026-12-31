// The adverts behind an estimate as cards: the estimator and the report of the panel. PURE.
import { formatNumber, formatUSD, formatUYU } from './format'
import type { PhotoTile } from './photoTile'
import type { PropertyEstimateComparable } from './propertyEstimate'

export const comparableTiles = (
  comparables: readonly Omit<PropertyEstimateComparable, 'usd'>[]
): (PhotoTile & { href: string })[] =>
  comparables.map(item => ({
    key: item.key,
    title: item.place || item.title,
    alt: item.title,
    href: item.path,
    photo: item.photo,
    value:
      item.price.currency === 'USD'
        ? formatUSD(item.price.amount, 0)
        : formatUYU(item.price.amount, 0),
    note: [
      item.bedrooms === null ? '' : item.bedrooms === 0 ? 'monoambiente' : `${item.bedrooms} dorm.`,
      item.areaM2 ? `${formatNumber(item.areaM2, 0)} m²` : '',
    ]
      .filter(Boolean)
      .join(' · '),
  }))
