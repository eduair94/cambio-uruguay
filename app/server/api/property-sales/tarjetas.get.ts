import { PropertySaleCatalogModel } from '../../models/PropertySaleCatalog'
import { connectDb } from '../../utils/db'
import {
  propertySaleSummaryProjection,
  publicPropertySaleSummary,
} from '../../utils/propertySalesPublic'
import { propertySaleValidKey, type PropertySaleSummary } from '../../../utils/propertySales'
import { propertySalesVisibleFilter } from '../../../utils/propertySalesQuery'
import { SALE_MAP_CARDS_MAX } from '../../../utils/propertySalesMap'

/**
 * The cards of a handful of adverts, by id, in the order asked.
 *
 * For the list beside the sale map: the pins carry no photo or title (server/api/property-sales/
 * mapa.get.ts), and this fills in the ones on screen. Not the search route: that one computes six
 * facets and a total for every request, and the map asks again on every pan.
 *
 * An id that is no longer in the catalogue is simply missing from the answer.
 */
export default defineEventHandler(async (event): Promise<{ items: PropertySaleSummary[] }> => {
  const raw = getQuery(event).keys
  const ids = [
    ...new Set((typeof raw === 'string' ? raw.split(',') : []).filter(propertySaleValidKey)),
  ].slice(0, SALE_MAP_CARDS_MAX)
  setResponseHeader(event, 'cache-control', 'public, max-age=60, s-maxage=120')
  if (!ids.length) return { items: [] }
  try {
    await connectDb()
    const rows = await PropertySaleCatalogModel.find({
      ...propertySalesVisibleFilter(),
      key: { $in: ids },
    })
      .select(propertySaleSummaryProjection)
      .maxTimeMS(10000)
      .lean()
    const byId = new Map<string, PropertySaleSummary>()
    for (const row of rows) {
      try {
        const item = publicPropertySaleSummary(row as PropertySaleSummary)
        byId.set(item.key, item)
      } catch {
        // A row without a usable price is not a card; the others still are.
      }
    }
    return { items: ids.flatMap(id => byId.get(id) ?? []) }
  } catch (error) {
    console.error('[api/property-sales/tarjetas] failed', error)
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({
      statusCode: 503,
      statusMessage: 'Property sale cards are temporarily unavailable',
      cause: error,
    })
  }
})
