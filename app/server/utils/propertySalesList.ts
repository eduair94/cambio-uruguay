import { PropertySaleCatalogModel } from '../models/PropertySaleCatalog'
import type { H3Event } from 'h3'
import type { Model } from 'mongoose'
import type { DirectorySource } from './closedDirectory'
import { connectDb } from './db'
import { createLastGood } from './lastGood'
import { softFacetPanel } from './softFacet'
import { loadPropertyDeals, propertyDealMark } from './propertyDeals'
import { loadPropertySalesCoverage, readPropertySalesMeta } from './propertySales'
import { propertySaleSummaryProjection, publicPropertySaleSummary } from './propertySalesPublic'
import {
  PROPERTY_SALES_COLLATION,
  normalizePropertySalesQuery,
  type PropertySalesResponse,
  type PropertySaleFacet,
} from '../../utils/propertySales'
import {
  propertySalesDealStages,
  propertySalesSort,
  propertySalesStages,
} from '../../utils/propertySalesQuery'

/** La cobertura es de lo que se publica hoy. */
const NO_COVERAGE = {
  value: { listings: 0, sources: [], computedAt: '' } as PropertySalesResponse['coverage'],
  stale: false,
}
/** El total y la página de cada búsqueda, como salieron la última vez que la base contestó. */
const lastGoodPage = createLastGood<{ total: number; pages: number; page: number; rows: any[] }>()

/**
 * El cuerpo de /api/property-sales. Con `source` contesta sobre las copias de lo que ya no se ofrece
 * (closedDirectory.ts): los mismos filtros, facetas y tarjetas, sin nada que hable del mercado de hoy
 * (oportunidades, rentabilidad, cobertura) y sin compartir la última página buena con lo publicado.
 */
export async function propertySalesListResponse(
  event: H3Event,
  raw: Record<string, unknown>,
  { model: copies, sort }: DirectorySource = {}
): Promise<PropertySalesResponse> {
  const onSale = !copies
  const model: Model<any> = copies ?? PropertySaleCatalogModel
  const query = normalizePropertySalesQuery(raw)
  try {
    await connectDb()
    const [{ value: meta, stale: staleMeta }, deals] = await Promise.all([
      readPropertySalesMeta(),
      onSale ? loadPropertyDeals('sale') : null,
    ])
    if (!meta) throw new Error('SALE_CATALOG_PREPARING')
    const usdUyu = meta?.usdUyu || 0
    const now = Date.now()
    const stages = propertySalesStages(query, usdUyu, now, onSale)
    const panel = softFacetPanel()
    // Con la base trabada una faceta vuelve vacía y los avisos salen igual (Sentry
    // CAMBIO-URUGUAY-BACKEND-C); el total y las filas vuelven como estaban hace un rato.
    // A location facet excludes itself and its more specific children so users can change area.
    const facet = (field: string, excluded: string[]) => {
      const input = { ...query }
      for (const name of excluded)
        (input as unknown as Record<string, unknown>)[name] =
          name === 'type' || name === 'source' ? 'all' : ''
      const counts = model
        .aggregate<{ _id: string; count: number }>([
          ...propertySalesStages(input, usdUyu, now, onSale),
          { $match: { [field]: { $type: 'string', $ne: '' } } },
          { $group: { _id: `$${field}`, count: { $sum: 1 } } },
          { $sort: { count: -1, _id: 1 } },
          { $limit: field === 'sellerName' ? 150 : 250 },
        ])
        .collation(PROPERTY_SALES_COLLATION)
        .option({ maxTimeMS: 10000 })
      return panel.soft(counts, [])
    }
    // Each claim an advert makes, counted on what the search already found: they are asked together.
    const claims = panel.soft(
      model
        .aggregate<{ _id: string; count: number }>([
          ...stages,
          { $project: { says: '$advert.says' } },
          { $unwind: '$says' },
          { $group: { _id: '$says', count: { $sum: 1 } } },
        ])
        .collation(PROPERTY_SALES_COLLATION)
        .option({ maxTimeMS: 10000 }),
      []
    )
    const search = async () => {
      const totals = await model
        .aggregate([...stages, { $count: 'total' }])
        .collation(PROPERTY_SALES_COLLATION)
        .option({ maxTimeMS: 10000 })
      const total = Number(totals[0]?.total) || 0
      const pages = Math.ceil(total / query.perPage)
      const page = Math.min(query.page, Math.max(1, pages))
      const rows = await model
        .aggregate([
          ...stages,
          ...propertySalesDealStages(query, deals?.order ?? []),
          { $sort: sort ?? propertySalesSort(query) },
          { $skip: (page - 1) * query.perPage },
          { $limit: query.perPage },
          { $project: propertySaleSummaryProjection },
        ])
        // The projection runs after the sort, so every matching advert crosses it
        // whole. `/api/rentals` hit Mongo's 100 MiB sort limit with this same
        // shape at its own inventory; allow bounded disk spill instead of a 503.
        .allowDiskUse(true)
        .collation(PROPERTY_SALES_COLLATION)
        .option({ maxTimeMS: 10000 })
      return { total, pages, page, rows }
    }
    const [
      result,
      departments,
      localities,
      neighborhoods,
      types,
      sellers,
      sources,
      coverage,
      says,
    ] = await Promise.all([
        onSale
          ? lastGoodPage(JSON.stringify(query), search)
          : search().then(value => ({ value, stale: false })),
        facet('department', ['department', 'zone', 'locality', 'neighborhood']),
        facet('locality', ['zone', 'locality', 'neighborhood']),
        facet('neighborhood', ['zone', 'neighborhood']),
        facet('propertyType', ['type']),
        facet('sellerName', ['seller']),
        facet('source', ['source']),
        onSale ? loadPropertySalesCoverage() : NO_COVERAGE,
        claims,
      ])
    const { total, pages, page, rows } = result.value
    const toFacet = (values: Array<{ _id: string; count: number }>): PropertySaleFacet[] =>
      values.map(row => ({ value: row._id, count: row.count }))
    setResponseHeader(
      event,
      'cache-control',
      staleMeta || result.stale || coverage.stale || panel.degraded()
        ? 'no-store'
        : 'public, max-age=60, s-maxage=120'
    )
    return {
      items: rows.map(row => {
        const summary = publicPropertySaleSummary(row)
        const { listingId, price } = summary
        if (!deals) return { ...summary, rentability: null }
        const deal = propertyDealMark(deals.byRow.get(summary.id), [
          { listingId, price: price.amount, currency: price.currency },
        ])
        return { ...summary, ...(deal && { deal }) }
      }),
      total,
      page,
      pages,
      perPage: query.perPage,
      usdUyu,
      query: { ...query, page },
      meta,
      coverage: coverage.value,
      facets: {
        departments: toFacet(departments),
        localities: toFacet(localities),
        neighborhoods: toFacet(neighborhoods),
        types: toFacet(types),
        sellers: toFacet(sellers),
        sources: toFacet(sources),
        claims: toFacet(says),
      },
    }
  } catch (error) {
    console.error('[api/property-sales] search failed', error)
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({
      statusCode: 503,
      statusMessage:
        error instanceof Error && error.message === 'SALE_CATALOG_PREPARING'
          ? 'Property sales catalogue is being prepared'
          : 'Property sales search is temporarily unavailable',
      // The public JSON stays generic; the report keeps what actually failed.
      cause: error,
    })
  }
}
