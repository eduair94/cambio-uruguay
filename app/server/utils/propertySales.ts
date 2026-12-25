import {
  PROPERTY_SALES_COLLATION,
  propertySaleIndexable,
  propertySalePath,
  type PropertySalesResponse,
} from '../../utils/propertySales'
import { PROPERTY_SALES_SEO_PILOT_KEYS } from '../../utils/propertySalesSeo'
import { propertySalesVisibleFilter } from '../../utils/propertySalesQuery'
import {
  PropertySaleCatalogModel,
  PropertySaleCatalogMetaModel,
} from '../models/PropertySaleCatalog'
import { createLastGood, type LastGoodResult } from './lastGood'
import { connectDb } from './db'
import {
  propertySaleDetailProjection,
  publicPropertySaleListing,
  publicPropertySalesMeta,
} from './propertySalesPublic'

let coverageCache: { expires: number; value: PropertySalesResponse['coverage'] } | null = null
const lastGoodMeta = createLastGood<ReturnType<typeof publicPropertySalesMeta>>()
/** Con la base trabada sirve la anterior, que lleva sus propias fechas, y lo dice en `stale`. */
export const readPropertySalesMeta = () =>
  lastGoodMeta('uy-sales', async () =>
    publicPropertySalesMeta(
      await PropertySaleCatalogMetaModel.findOne({ key: 'uy-sales' })
        .select({ _id: 0 })
        .maxTimeMS(10000)
        .lean()
    )
  )
/** La misma lectura para quien no arma una respuesta cacheable. */
export const loadPropertySalesMeta = async () => (await readPropertySalesMeta()).value
const lastGoodCoverage = createLastGood<PropertySalesResponse['coverage']>()
/** Whole visible catalogue, never the last scrape batch and never the user's selected results. */
export async function loadPropertySalesCoverage(): Promise<
  LastGoodResult<PropertySalesResponse['coverage']>
> {
  if (coverageCache && coverageCache.expires > Date.now())
    return { value: coverageCache.value, stale: false }
  // Con la base trabada sirve el conteo anterior, con la hora en que se contó: tumbaba el
  // directorio por un dato del pie.
  const coverage = await lastGoodCoverage('sale', countVisibleSales)
  // Una copia vieja no entra acá: la consulta siguiente vuelve a probar la base.
  if (!coverage.stale) coverageCache = { value: coverage.value, expires: Date.now() + 60_000 }
  return coverage
}

async function countVisibleSales(): Promise<PropertySalesResponse['coverage']> {
  const now = Date.now()
  const rows = await PropertySaleCatalogModel.aggregate([
    { $match: propertySalesVisibleFilter(now) },
    { $group: { _id: '$source', listings: { $sum: 1 }, lastSeen: { $max: '$lastSeen' } } },
  ])
    .collation(PROPERTY_SALES_COLLATION)
    .option({ maxTimeMS: 10000 })
  return {
    computedAt: new Date(now).toISOString(),
    listings: rows.reduce((sum, row) => sum + row.listings, 0),
    sources: rows
      .filter(row => row._id === 'infocasas' || row._id === 'casasweb')
      .map(row => ({ key: row._id, listings: row.listings, lastSeen: row.lastSeen || null })),
  }
}
/** Same gate as each dossier. Re-reading an advert is not a content change: omit lastmod. */
export async function loadPropertySaleSitemapUrls(): Promise<Array<{ loc: string }>> {
  if (!PROPERTY_SALES_SEO_PILOT_KEYS.length) return []
  await connectDb()
  const rows = await PropertySaleCatalogModel.find({
    ...propertySalesVisibleFilter(),
    key: { $in: PROPERTY_SALES_SEO_PILOT_KEYS },
  })
    .select(propertySaleDetailProjection)
    .limit(50)
    .maxTimeMS(10000)
    .lean()
  return rows
    .map(publicPropertySaleListing)
    .filter(property => propertySaleIndexable(property))
    .map(property => ({ loc: propertySalePath(property.key) }))
}
