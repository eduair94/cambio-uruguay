import { PropertySaleCatalogModel } from '../models/PropertySaleCatalog'
import type { H3Event } from 'h3'
import type { Model } from 'mongoose'
import { connectDb } from './db'
import { loadPropertyDeals } from './propertyDeals'
import { readPropertySalesMeta } from './propertySales'
import { propertySaleMapPointProjection, publicPropertySaleMapPoint } from './propertySalesPublic'
import {
  PROPERTY_SALES_COLLATION,
  normalizePropertySalesQuery,
  type PropertySalesMapResponse,
} from '../../utils/propertySales'
import {
  propertySalesDealStages,
  propertySalesLocatedFilter,
  propertySalesSort,
  propertySalesStages,
} from '../../utils/propertySalesQuery'
import { resolvePropertySaleZone } from '../../utils/propertySaleZones'
import {
  SALE_MAP_MAX_POINTS,
  parseSaleMapBox,
  saleMapBoxFilter,
} from '../../utils/propertySalesMap'

/**
 * The pins of the sale map for the current filters.
 *
 * Its own route, like /api/rentals/mapa: the list sends 24 whole adverts and the map needs the
 * opposite, many adverts with very few fields. Until 2026-12-07 it answered 400 whole summaries
 * (photo, title, areas, advertiser) for pins that drew a dot; now it answers up to 3.000 pins with
 * what a pin draws, and the advert is asked for when the visitor opens it.
 *
 * `bbox=south,west,north,east` ("search this area") keeps only the adverts inside that box, so a
 * search with more located adverts than the cap can still show every one of a neighbourhood. The
 * totals stay those of the whole search; `inArea` counts the box.
 *
 * With `copies` (server/utils/closedDirectory.ts) the pins are the closed adverts of the search.
 */
export async function propertySalesMapResponse(
  event: H3Event,
  raw: Record<string, unknown>,
  copies?: Model<any>
): Promise<PropertySalesMapResponse> {
  const model: Model<any> = copies ?? PropertySaleCatalogModel
  const query = normalizePropertySalesQuery(raw)
  try {
    await connectDb()
    const { value: meta, stale } = await readPropertySalesMeta()
    if (!meta) throw new Error('SALE_CATALOG_PREPARING')
    const stages = propertySalesStages(query, meta?.usdUyu || 0, Date.now(), !copies)
    const located = [...stages, { $match: propertySalesLocatedFilter() }]
    const box = parseSaleMapBox(raw.bbox)
    const inBox = box ? [...located, { $match: saleMapBoxFilter(box) }] : located
    const sort = propertySalesSort(query)
    const deals = !copies && query.sort === 'opportunity' ? await loadPropertyDeals('sale') : null
    const sortFields = Object.fromEntries(Object.keys(sort).map(field => [field, 1]))
    const [totals, locatedTotals, rows, zoneGroups, boxTotals] = await Promise.all([
      model
        .aggregate([...stages, { $count: 'total' }])
        .collation(PROPERTY_SALES_COLLATION)
        .option({ maxTimeMS: 10000 }),
      model
        .aggregate([...located, { $count: 'total' }])
        .collation(PROPERTY_SALES_COLLATION)
        .option({ maxTimeMS: 10000 }),
      model
        .aggregate([
          ...inBox,
          ...propertySalesDealStages(query, deals?.order ?? []),
          // Only a pin's fields and the sort's own cross the sort: every located advert goes
          // through it, and whole documents (description, photos) were most of its weight.
          { $project: { ...propertySaleMapPointProjection, ...sortFields } },
          { $sort: sort },
          { $limit: SALE_MAP_MAX_POINTS },
          { $project: propertySaleMapPointProjection },
        ])
        // The same order as the list, over the located adverts; it may still spill to disk.
        .allowDiskUse(true)
        .collation(PROPERTY_SALES_COLLATION)
        .option({ maxTimeMS: 10000 }),
      // Zone markers aggregate only adverts WITHOUT a published coordinate. They link back to
      // that neighborhood's list and must never pretend to pinpoint a particular home.
      model
        .aggregate([
          ...stages,
          {
            $match: {
              $nor: [propertySalesLocatedFilter()],
              department: 'Montevideo',
              neighborhood: { $type: 'string', $ne: '' },
            },
          },
          {
            $group: {
              _id: { department: '$department', neighborhood: '$neighborhood' },
              count: { $sum: 1 },
            },
          },
          { $sort: { count: -1 } },
          { $limit: 250 },
        ])
        .collation(PROPERTY_SALES_COLLATION)
        .option({ maxTimeMS: 10000 }),
      box
        ? model
            .aggregate([...inBox, { $count: 'total' }])
            .collation(PROPERTY_SALES_COLLATION)
            .option({ maxTimeMS: 10000 })
        : null,
    ])
    const points = rows.flatMap(row => {
      const point = publicPropertySaleMapPoint(row)
      return point ? [point] : []
    })
    setResponseHeader(
      event,
      'cache-control',
      stale ? 'no-store' : 'public, max-age=60, s-maxage=120'
    )
    return {
      points,
      zones: zoneGroups.flatMap(row => {
        const location = resolvePropertySaleZone(row._id.department, row._id.neighborhood)
        return location
          ? [
              {
                department: row._id.department,
                neighborhood: row._id.neighborhood,
                lat: location.lat,
                lng: location.lng,
                count: row.count,
              },
            ]
          : []
      }),
      total: Number(totals[0]?.total) || 0,
      located: Number(locatedTotals[0]?.total) || 0,
      inArea: boxTotals ? Number(boxTotals[0]?.total) || 0 : null,
      shown: points.length,
      limit: SALE_MAP_MAX_POINTS,
    }
  } catch (error) {
    console.error('[api/property-sales/mapa] failed', error)
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({
      statusCode: 503,
      statusMessage:
        error instanceof Error && error.message === 'SALE_CATALOG_PREPARING'
          ? 'Property sales catalogue is being prepared'
          : 'Property sales map is temporarily unavailable',
      // The public JSON stays generic; the report keeps what actually failed.
      cause: error,
    })
  }
}
