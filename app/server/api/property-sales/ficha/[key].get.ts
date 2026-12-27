import { REMOVED_SALE } from '../../../../utils/closedRemoved'
import { PropertySaleCatalogModel } from '../../../models/PropertySaleCatalog'
import { findClosedCopy } from '../../../utils/closedCopy'
import { connectDb } from '../../../utils/db'
import { marketHistory } from '../../../utils/priceHistory'
import { propertyHasContact } from '../../../utils/propertyContactStore'
import { saleContactListing } from '../../../utils/propertyContacts'
import { rentComparables } from '../../../utils/rentComparables'
import { readPropertySalesMeta } from '../../../utils/propertySales'
import {
  propertySaleDetailProjection,
  propertySaleSummaryProjection,
  publicPropertySaleListing,
  publicPropertySaleSummary,
} from '../../../utils/propertySalesPublic'
import {
  PROPERTY_SALES_COLLATION,
  propertySaleIndexable,
  propertySaleValidKey,
  type PropertySaleDetailResponse,
} from '../../../../utils/propertySales'
import { propertySalesVisibleFilter } from '../../../../utils/propertySalesQuery'

/** La copia de una que ya no se ofrece: qué pedía y qué pasó, sin teléfono ni nada del mercado de hoy. */
async function findClosedSale(key: string): Promise<PropertySaleDetailResponse['property'] | null> {
  const copy = await findClosedCopy('viviendas', key, propertySaleDetailProjection)
  if (!copy) return null
  const { closed } = copy
  const { publicContact: _contact, ...property } = publicPropertySaleListing(
    copy.row as unknown as Parameters<typeof publicPropertySaleListing>[0]
  )
  return {
    ...property,
    ...(closed.state === 'removed' && REMOVED_SALE),
    rentability: null,
    closed,
  }
}

export default defineEventHandler(async (event): Promise<PropertySaleDetailResponse> => {
  const key = getRouterParam(event, 'key')
  if (!propertySaleValidKey(key))
    throw createError({ statusCode: 404, statusMessage: 'Property sale advert is not available' })
  let page: PropertySaleDetailResponse | null = null
  let stale: boolean | undefined
  try {
    await connectDb()
    const [row, meta] = await Promise.all([
      PropertySaleCatalogModel.findOne({ ...propertySalesVisibleFilter(), key })
        .select(propertySaleDetailProjection)
        .maxTimeMS(10000)
        .lean(),
      readPropertySalesMeta(),
    ])
    stale = meta.stale
    const property: PropertySaleDetailResponse['property'] | null = row
      ? publicPropertySaleListing(row)
      : await findClosedSale(key).catch(error => {
          console.error('[api/property-sales/ficha] closed copy skipped', error)
          return null
        })
    if (property) {
      // Similar adverts are independent records; these are not identity matches or a valuation.
      const location: Record<string, unknown> = { department: property.department }
      if (property.locality) location.locality = property.locality
      if (property.neighborhood) location.neighborhood = property.neighborhood
      // They are also optional and the page hides an empty list, so a slow scan must not take the
      // advert down with it: a 10 s time limit under load once turned the whole ficha into a 503.
      let related: Parameters<typeof publicPropertySaleSummary>[0][] = []
      if (property.department && (property.locality || property.neighborhood)) {
        try {
          related = await PropertySaleCatalogModel.find({
            ...propertySalesVisibleFilter(),
            ...location,
            propertyType: property.propertyType,
            key: { $ne: key },
            ...(property.bedrooms !== null ? { bedrooms: property.bedrooms } : {}),
          })
            .select(propertySaleSummaryProjection)
            .sort({ publishedAt: -1, firstSeen: -1, key: 1 })
            .limit(6)
            .collation(PROPERTY_SALES_COLLATION)
            .maxTimeMS(3000)
            .lean()
        } catch (error) {
          console.error('[api/property-sales/ficha] similar adverts skipped', error)
        }
      }
      // El historial del aviso es opcional: si la lectura falla, la ficha sale igual y sin bloque.
      const history = await marketHistory('venta', [property.key]).catch(error => {
        console.error('[api/property-sales/ficha] price history skipped', error)
        return new Map()
      })
      // The rents behind the estimate are optional too: without them the block says how many there were.
      const comparables = await rentComparables(row).catch(error => {
        console.error('[api/property-sales/ficha] rent comparables skipped', error)
        return []
      })
      page = {
        property,
        usdUyu: meta.value?.usdUyu || 0,
        indexable: !property.closed && propertySaleIndexable(property),
        similar: related.map(publicPropertySaleSummary),
        rentComparables: comparables,
        priceHistory: history.get(property.key) ?? null,
        // El botón «Ver teléfono»: sólo el booleano; el número se pide aparte. Opcional.
        hasContact: !property.closed && (await propertyHasContact(saleContactListing(property))),
      }
    }
  } catch (error) {
    console.error('[api/property-sales/ficha] failed', error)
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({
      statusCode: 503,
      statusMessage: 'Property sale advert is temporarily unavailable',
      // The public JSON stays generic; the report keeps what actually failed.
      cause: error,
    })
  }
  if (!page) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({ statusCode: 404, statusMessage: 'Property sale advert is not available' })
  }
  setResponseHeader(event, 'cache-control', stale ? 'no-store' : 'public, max-age=30, s-maxage=60')
  return page
})
