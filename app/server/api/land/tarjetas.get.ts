import { LAND_CARDS_MAX, landKeys, type LandCard } from '../../../utils/land'
import { landIsFresh } from '../../../utils/landSearch'
import { landCatalogFor } from '../../utils/landIndex'

/** The cards of a handful of adverts, in the order asked; one no longer on offer is left out. */
export default defineEventHandler(async (event): Promise<{ items: LandCard[] }> => {
  const keys = landKeys(getQuery(event).claves, LAND_CARDS_MAX)
  const catalog = await landCatalogFor(event)
  const now = Date.now()
  setResponseHeader(
    event,
    'cache-control',
    catalog ? 'public, max-age=60, s-maxage=120' : 'no-store'
  )
  return {
    items: keys.flatMap(key => {
      const card = catalog?.byKey.get(key)
      return card && landIsFresh(card, now) ? [card] : []
    }),
  }
})
