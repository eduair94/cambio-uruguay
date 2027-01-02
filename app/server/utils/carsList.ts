import type { H3Event } from 'h3'
import {
  CAR_BODY_LABELS,
  CAR_SOURCE_RULES,
  CARS_PER_PAGE,
  carsMatch,
  normalizeCarsQuery,
  type CarsQuery,
  type CarsResponse,
} from '../../utils/cars'
import { ADVERT_CLAIM_LABELS, CAR_ADVERT_CLAIMS, advertFilterList } from '../../utils/advertFacts'
import { CAR_SALE_SPEEDS, CAR_SALE_SPEED_LABELS } from '../../utils/carSaleSpeed'
import {
  CAR_PARTS_COSTS,
  CAR_PARTS_COST_LABELS,
  CAR_PARTS_EASES,
  CAR_PARTS_EASE_LABELS,
} from '../../utils/carParts'
import { CAR_REVIEW_BANDS, CAR_REVIEW_BAND_LABELS, carReviewBand } from '../../utils/carReviews'
import { CAR_SIZES, CAR_SIZE_LABELS } from '../../utils/carSize'
import { mergeCarBrandFacets } from '../../utils/carFacets'
import { loadCarAdvisor, loadCarCatalogMeta, loadCarNewCatalogMeta, publicCarRow } from './cars'
import { carsFacet, searchCars } from './carsSearch'
import type { DirectorySource } from './closedDirectory'
import { connectDb } from './db'
import { withFacebookCovers } from './facebookCovers'
import { createLastGood } from './lastGood'
import { softFacetPanel } from './softFacet'

/** El total y la página de cada búsqueda, como salieron la última vez que la base contestó. */
const lastGoodPage = createLastGood<Awaited<ReturnType<typeof searchCars>>>()

/**
 * La lista del buscador de autos, sobre lo publicado o, con `source`, sobre las copias de lo que ya no
 * se ofrece (`/api/cars/vendidos`): ésas son sólo de usados, no dan teléfonos y no usan `lastGoodPage`,
 * que se guarda por la consulta y no sabe de los filtros propios de esa página.
 */
export async function carsListResponse(
  event: H3Event,
  raw: Record<string, unknown>,
  source: DirectorySource = {}
): Promise<CarsResponse> {
  const query = normalizeCarsQuery(raw)
  const closed = !!source.model
  try {
    await connectDb()
    // Los 0 km son un agregado: sin ellos (todavía no hay, o la lectura falló) los usados salen igual.
    const [meta, newMeta] = await Promise.all([
      loadCarCatalogMeta(),
      closed ? null : loadCarNewCatalogMeta().catch(() => null),
    ])
    if (!meta) throw new Error('CAR_CATALOG_PREPARING')
    const now = new Date()
    const { freshDays } = meta
    const panel = softFacetPanel()
    /**
     * Una faceta cuenta los avisos que hay con los demás filtros puestos, sin el suyo. Con la base
     * trabada vuelve vacía: los avisos salen igual (Sentry CAMBIO-URUGUAY-BACKEND-C).
     */
    const facet = (
      own: Partial<CarsQuery>,
      slugField: string,
      nameField: string,
      limit: number,
      list = false
    ) =>
      panel.soft(
        carsFacet(
          query,
          carsMatch({ ...query, ...own }, now, freshDays),
          slugField,
          nameField,
          limit,
          source.model,
          list
        ),
        []
      )
    const [
      page,
      brands,
      models,
      departments,
      sources,
      bodies,
      sizes,
      saleSpeeds,
      partsEases,
      partsCosts,
      ratings,
      claims,
      advisor,
    ] = await Promise.all([
      closed
        ? searchCars(query, now, freshDays, source).then(value => ({ value, stale: false }))
        : lastGoodPage(JSON.stringify(query), () => searchCars(query, now, freshDays)),
      facet({ brand: '', model: '' }, 'brandSlug', 'brand', 150),
      query.brand ? facet({ model: '' }, 'marketSlug', 'model', 200) : Promise.resolve([]),
      facet({ department: '' }, 'department', 'department', 19),
      facet({ source: '' }, 'source', 'source', 10),
      facet({ body: '' }, 'body.type', 'body.type', 12),
      facet({ size: [] }, 'size.type', 'size.type', 5),
      facet({ sale: [] }, 'saleSpeed.tier', 'saleSpeed.tier', 3),
      facet({ rep: [] }, 'parts.ease', 'parts.ease', 3),
      facet({ repcosto: [] }, 'parts.cost', 'parts.cost', 3),
      // Uno por puntaje (41 posibles); abajo se suman por tramo.
      facet({ puntaje: [] }, 'review.score', 'review.score', 41),
      // Se piden todas a la vez, así que cada una cuenta lo que quedaría al sumarla a las puestas.
      facet({}, 'advert.says', 'advert.says', 40, true),
      // Opcional y con caché propia: sin él la lista sale igual.
      !closed && query.fuel.includes('hibrido') ? loadCarAdvisor().catch(() => null) : null,
    ])
    const { total, rows } = page.value
    setResponseHeader(
      event,
      'cache-control',
      page.stale || panel.degraded() ? 'no-store' : 'public, max-age=60, s-maxage=120'
    )
    const response: CarsResponse = {
      generatedAt: meta.generatedAt,
      usdUyu: meta.usdUyu,
      total,
      page: query.page,
      perPage: CARS_PER_PAGE,
      items: await withFacebookCovers(
        rows.map(row => ({ ...publicCarRow(row), ...(closed && { hasContact: false }) })),
        { link: 'permalink', photo: 'picture' }
      ),
      facets: {
        brands: mergeCarBrandFacets(brands),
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
        ratings: CAR_REVIEW_BANDS.flatMap(band => {
          const count = ratings
            .filter(item => carReviewBand(Number(item.slug)) === band)
            .reduce((total, item) => total + item.count, 0)
          return count ? [{ slug: band, name: CAR_REVIEW_BAND_LABELS[band], count }] : []
        }),
        claims: advertFilterList(CAR_ADVERT_CLAIMS).flatMap(claim => {
          const found = claims.find(item => item.slug === claim)
          return found ? [{ ...found, name: ADVERT_CLAIM_LABELS[claim] }] : []
        }),
      },
      newCars: newMeta && { listings: newMeta.listings, lastReadAt: newMeta.lastReadAt },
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
}
