import { landValidKey, type LandCard, type LandDetailResponse } from '../../../../utils/land'
import { landIsFresh } from '../../../../utils/landSearch'
import { landCatalogFor, landUnavailable, readLandRow } from '../../../utils/landIndex'
import { landListing } from '../../../utils/landPublic'

const COMPARABLES = 8
const TWINS = 4
const NEARBY = 6

/** One advert with what its price was compared with. */
export default defineEventHandler(async (event): Promise<LandDetailResponse> => {
  const key = getRouterParam(event, 'key')
  /** Its zone travels with the 404: the page offers what is still for sale there. */
  const missing = (zone: string | null = null) => {
    setResponseHeader(event, 'cache-control', 'no-store')
    return createError({
      statusCode: 404,
      statusMessage: 'Land advert is not available',
      data: { zone },
    })
  }
  if (!landValidKey(key)) throw missing()
  const catalog = await landCatalogFor(event)
  const row = await readLandRow(key).catch(error => {
    throw landUnavailable(event, error)
  })
  const now = Date.now()
  if (!catalog || !row || !landIsFresh(row, now)) throw missing(row?.zone ?? null)

  const cards = (keys: readonly string[], limit: number): LandCard[] =>
    keys
      .flatMap(other => {
        const card = catalog.byKey.get(other)
        return card && landIsFresh(card, now) ? [card] : []
      })
      .slice(0, limit)
  const comparables = cards(row.compare?.keys ?? [], COMPARABLES)
  const twins = cards(row.twins ?? [], TWINS)
  const m2 = row.area?.m2 ?? 0
  const nearby = comparables.length
    ? []
    : catalog.rows
        .filter(
          card =>
            card.key !== key &&
            card.kind === row.kind &&
            row.zone !== null &&
            card.zone === row.zone &&
            !row.twins?.includes(card.key) &&
            landIsFresh(card, now)
        )
        .sort((a, b) => Math.abs((a.area?.m2 ?? 0) - m2) - Math.abs((b.area?.m2 ?? 0) - m2))
        .slice(0, NEARBY)
  setResponseHeader(event, 'cache-control', 'public, max-age=60, s-maxage=120')
  return {
    land: landListing(row),
    zone: (row.zone && catalog.zones.get(row.zone)) || null,
    comparables,
    twins,
    nearby,
  }
})
