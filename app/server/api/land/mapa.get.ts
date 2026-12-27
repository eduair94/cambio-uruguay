import { landNormalizeQuery, type LandMapResponse } from '../../../utils/land'
import { landMap, landSearch } from '../../../utils/landSearch'
import { landCatalogFor, landWords } from '../../utils/landIndex'

/** The whole search on the map: light pins, and a marker per place for the adverts without a point. */
export default defineEventHandler(async (event): Promise<LandMapResponse> => {
  const query = landNormalizeQuery(getQuery(event))
  const catalog = await landCatalogFor(event)
  if (!catalog) {
    setResponseHeader(event, 'cache-control', 'no-store')
    return { points: [], zones: [], total: 0, unplaced: 0 }
  }
  const words = landWords(query.q, catalog)
  const { rows } = landSearch(catalog, query, { now: Date.now(), words, count: false })
  setResponseHeader(event, 'cache-control', 'public, max-age=60, s-maxage=120')
  return landMap(catalog, rows)
})
