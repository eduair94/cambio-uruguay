import {
  CAR_BODY_LABELS,
  CAR_SOURCE_RULES,
  CARS_PER_PAGE,
  carsMatch,
  carsSort,
  carsSortField,
  normalizeCarsQuery,
  type CarFacet,
  type CarsResponse,
} from '../../../utils/cars'
import { CAR_SALE_SPEEDS, CAR_SALE_SPEED_LABELS } from '../../../utils/carSaleSpeed'
import {
  CAR_PARTS_COSTS,
  CAR_PARTS_COST_LABELS,
  CAR_PARTS_EASES,
  CAR_PARTS_EASE_LABELS,
} from '../../../utils/carParts'
import { CAR_SIZES, CAR_SIZE_LABELS } from '../../../utils/carSize'
import { CarCatalogModel } from '../../models/CarCatalog'
import {
  carListingProjection,
  loadCarAdvisor,
  loadCarCatalogMeta,
  publicCarRow,
} from '../../utils/cars'
import { connectDb } from '../../utils/db'
import { withFacebookCovers } from '../../utils/facebookCovers'

async function facet(
  match: Record<string, unknown>,
  slugField: string,
  nameField: string,
  limit: number
): Promise<CarFacet[]> {
  const rows = await CarCatalogModel.aggregate<{ _id: string; name: string; count: number }>([
    { $match: match },
    { $group: { _id: `$${slugField}`, name: { $first: `$${nameField}` }, count: { $sum: 1 } } },
    // Los autos sin el dato son un grupo más: sin sacarlo acá ocupa un lugar del tope y deja afuera
    // a la opción con menos autos.
    { $match: { _id: { $nin: [null, ''] } } },
    { $sort: { count: -1, _id: 1 } },
    { $limit: limit },
  ]).option({ maxTimeMS: 10_000 })
  return rows.map(row => ({ slug: String(row._id), name: String(row.name), count: row.count }))
}

export default defineEventHandler(async event => {
  const query = normalizeCarsQuery(getQuery(event) as Record<string, unknown>)
  try {
    await connectDb()
    const meta = await loadCarCatalogMeta()
    if (!meta) throw new Error('CAR_CATALOG_PREPARING')
    const now = new Date()
    const match = carsMatch(query, now, meta.freshDays)
    // "Menos kilómetros" must not lead with adverts whose km we refused to publish, nor any other
    // ascending order with the cars that lack its figure: a missing one would sort first.
    const sortField = carsSortField(query)
    if (sortField) match[sortField] = { ...((match[sortField] as object) || {}), $ne: null }
    const [
      total,
      rows,
      brands,
      models,
      departments,
      sources,
      bodies,
      sizes,
      saleSpeeds,
      partsEases,
      partsCosts,
      advisor,
    ] = await Promise.all([
      CarCatalogModel.countDocuments(match).maxTimeMS(10_000),
      CarCatalogModel.find(match)
        .select(carListingProjection)
        .sort(carsSort(query))
        .skip((query.page - 1) * CARS_PER_PAGE)
        .limit(CARS_PER_PAGE)
        .maxTimeMS(10_000)
        .lean(),
      facet(
        carsMatch({ ...query, brand: '', model: '' }, now, meta.freshDays),
        'brandSlug',
        'brand',
        150
      ),
      query.brand
        ? facet(carsMatch({ ...query, model: '' }, now, meta.freshDays), 'marketSlug', 'model', 200)
        : Promise.resolve([]),
      facet(
        carsMatch({ ...query, department: '' }, now, meta.freshDays),
        'department',
        'department',
        19
      ),
      facet(carsMatch({ ...query, source: '' }, now, meta.freshDays), 'source', 'source', 10),
      facet(carsMatch({ ...query, body: '' }, now, meta.freshDays), 'body.type', 'body.type', 12),
      facet(carsMatch({ ...query, size: [] }, now, meta.freshDays), 'size.type', 'size.type', 5),
      facet(
        carsMatch({ ...query, sale: [] }, now, meta.freshDays),
        'saleSpeed.tier',
        'saleSpeed.tier',
        3
      ),
      facet(carsMatch({ ...query, rep: [] }, now, meta.freshDays), 'parts.ease', 'parts.ease', 3),
      facet(
        carsMatch({ ...query, repcosto: [] }, now, meta.freshDays),
        'parts.cost',
        'parts.cost',
        3
      ),
      // Opcional y con caché propia: sin él la lista sale igual.
      query.fuel.includes('hibrido') ? loadCarAdvisor().catch(() => null) : null,
    ])
    setResponseHeader(event, 'cache-control', 'public, max-age=60, s-maxage=120')
    const response: CarsResponse = {
      generatedAt: meta.generatedAt,
      usdUyu: meta.usdUyu,
      total,
      page: query.page,
      perPage: CARS_PER_PAGE,
      items: await withFacebookCovers(
        rows.map(row => publicCarRow(row as Record<string, unknown>)),
        { link: 'permalink', photo: 'picture' }
      ),
      facets: {
        brands,
        models,
        departments,
        sources: sources
          .filter(item => item.slug in CAR_SOURCE_RULES)
          .map(item => ({
            ...item,
            name: CAR_SOURCE_RULES[item.slug as keyof typeof CAR_SOURCE_RULES].name,
          })),
        bodies: bodies
          .filter(item => item.slug in CAR_BODY_LABELS)
          .map(item => ({
            ...item,
            name: CAR_BODY_LABELS[item.slug as keyof typeof CAR_BODY_LABELS],
          })),
        // De chico a grande, no por cantidad: es una escala.
        sizes: CAR_SIZES.flatMap(size => {
          const found = sizes.find(item => item.slug === size)
          return found ? [{ ...found, name: CAR_SIZE_LABELS[size] }] : []
        }),
        // De rápida a lenta, también una escala.
        saleSpeeds: CAR_SALE_SPEEDS.flatMap(speed => {
          const found = saleSpeeds.find(item => item.slug === speed)
          return found ? [{ ...found, name: CAR_SALE_SPEED_LABELS[speed] }] : []
        }),
        // Repuestos: de fácil a difícil y de económico a caro.
        partsEases: CAR_PARTS_EASES.flatMap(ease => {
          const found = partsEases.find(item => item.slug === ease)
          return found ? [{ ...found, name: CAR_PARTS_EASE_LABELS[ease] }] : []
        }),
        partsCosts: CAR_PARTS_COSTS.flatMap(cost => {
          const found = partsCosts.find(item => item.slug === cost)
          return found ? [{ ...found, name: CAR_PARTS_COST_LABELS[cost] }] : []
        }),
      },
      insuranceFuel: advisor?.data.costs?.insuranceFuel,
      coverage: {
        listings: meta.listings,
        lastReadAt: meta.lastReadAt,
        lastFullReadAt: meta.lastFullReadAt,
        reportedTotal: meta.reportedTotal,
        opportunities: meta.opportunities,
        models: meta.models.slice(0, 60),
        sources: meta.sources ?? [],
      },
    }
    return response
  } catch (error) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({
      statusCode: 503,
      statusMessage: 'Used-car directory is temporarily unavailable',
      cause: error,
    })
  }
})
