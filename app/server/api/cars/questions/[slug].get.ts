// GET /api/cars/questions/<slug>: una pregunta de compra con su respuesta. Las cifras son las que
// dejó `currency-car-questions`; acá sólo se agregan los avisos vigentes y lo que el asesor sabe de
// cada modelo. Una comparación la arma el mismo cargador que el comparador.
import {
  CAR_QUESTION_LISTINGS,
  carQuestionDirectoryQuery,
  carQuestionSlugValid,
  spreadByModel,
  type CarQuestionCompareResponse,
  type CarQuestionCriteria,
  type CarQuestionPageModel,
  type CarQuestionResponse,
  type CarQuestionSearchResponse,
  type CarQuestionSummary,
} from '../../../../utils/carQuestions'
import { CAR_MARKET_INDEX_MIN, carsMatch, normalizeCarsQuery } from '../../../../utils/cars'
import type { PublicCarAdvisorModel, PublicCarListing } from '../../../../utils/carsPublic'
import { CarCatalogModel } from '../../../models/CarCatalog'
import { CarQuestionModel, type CarQuestionDoc } from '../../../models/CarQuestion'
import { loadCarComparison } from '../../../utils/carCompare'
import {
  carQuestionFresh,
  carQuestionModelName,
  loadCarQuestionIndex,
  relatedCarQuestions,
} from '../../../utils/carQuestions'
import {
  carListingProjection,
  loadCarAdvisor,
  loadCarCatalogMeta,
  publicCarRow,
} from '../../../utils/cars'
import { connectDb } from '../../../utils/db'

/** La respuesta ya está calculada: sin este agregado se publica igual, y queda en el log qué faltó. */
async function orElse<T>(read: Promise<T>, fallback: T, what: string): Promise<T> {
  try {
    return await read
  } catch (error) {
    console.warn(`[car-questions] ${what} unavailable:`, error)
    return fallback
  }
}

/** De los avisos que cumplen se leen más de los que se muestran, para repartirlos entre modelos. */
const LISTINGS_READ = 120

async function liveListings(
  criteria: CarQuestionCriteria,
  models: readonly string[],
  freshDays: number
): Promise<PublicCarListing[]> {
  const rows = await CarCatalogModel.find({
    ...carsMatch(normalizeCarsQuery(carQuestionDirectoryQuery(criteria)), new Date(), freshDays),
    // Una moneda deducida contra autos parecidos no es un precio publicado.
    currencyInferred: { $ne: true },
  })
    .select(carListingProjection)
    .sort({ year: -1, priceUsd: 1, key: 1 })
    .limit(LISTINGS_READ)
    .maxTimeMS(5_000)
    .lean()
  return spreadByModel(
    rows.map(row => publicCarRow(row as Record<string, unknown>)),
    CAR_QUESTION_LISTINGS,
    models
  )
}

/** Consumo y repuestos de la variante que se pregunta, de la tabla del asesor. */
function advisorFacts(model: PublicCarAdvisorModel | undefined, criteria: CarQuestionCriteria) {
  const variant = model?.variants
    .filter(
      item =>
        (!criteria.fuel || item.fuel === criteria.fuel) &&
        (!criteria.transmission || item.transmission === criteria.transmission)
    )
    .sort((a, b) => b.adverts - a.adverts)[0]
  return {
    litersPer100Km: variant && variant.fuel !== 'electrico' ? variant.litersPer100Km : null,
    partsIndex: model?.parts?.index ?? null,
  }
}

async function searchPage(
  doc: CarQuestionDoc & { criteria: CarQuestionCriteria; summary: CarQuestionSummary }
): Promise<Omit<CarQuestionSearchResponse, 'related' | 'modelName'>> {
  const [meta, advisor] = await Promise.all([
    orElse(loadCarCatalogMeta(), null, 'catalog meta'),
    orElse(loadCarAdvisor(), null, 'advisor'),
  ])
  const indexed = new Set(
    (meta?.models ?? [])
      .filter(model => model.listings >= CAR_MARKET_INDEX_MIN)
      .map(model => model.slug)
  )
  const bySlug = new Map((advisor?.data.models ?? []).map(model => [model.marketSlug, model]))
  const models: CarQuestionPageModel[] = doc.summary.models.map(row => ({
    ...row,
    hasPage: indexed.has(row.marketSlug),
    ...advisorFacts(bySlug.get(row.marketSlug), doc.criteria),
  }))
  return {
    kind: 'search',
    slug: doc.slug,
    criteria: doc.criteria,
    asks: doc.asks,
    analyzedAt: new Date(doc.analyzedAt).toISOString(),
    indexable: carQuestionFresh(doc),
    summary: { ...doc.summary, models },
    listings: await orElse(
      liveListings(
        doc.criteria,
        models.map(row => row.marketSlug),
        meta?.freshDays ?? 4
      ),
      [],
      'listings'
    ),
  }
}

async function comparePage(
  doc: CarQuestionDoc
): Promise<Omit<CarQuestionCompareResponse, 'related'> | null> {
  const snapshot = await loadCarAdvisor()
  if (!snapshot) throw new Error('CAR_ADVISOR_PREPARING')
  const {
    options: _options,
    popular: _popular,
    rivals: _rivals,
    ...comparison
  } = await loadCarComparison(
    snapshot,
    doc.models.map(slug => ({ slug, fuel: null, transmission: null }))
  )
  // Un modelo que salió de la tabla del asesor deja la pregunta sin una de sus dos mitades.
  if (comparison.columns.length !== doc.models.length || comparison.example) return null
  return {
    kind: 'compare',
    slug: doc.slug,
    asks: doc.asks,
    analyzedAt: snapshot.generatedAt,
    indexable: carQuestionFresh(doc),
    comparison,
  }
}

export default defineEventHandler(async (event): Promise<CarQuestionResponse> => {
  const slug = getRouterParam(event, 'slug')
  const missing = () => createError({ statusCode: 404, statusMessage: 'Question not found' })
  if (!carQuestionSlugValid(slug)) throw missing()

  let response: CarQuestionResponse | null = null
  try {
    await connectDb()
    const doc = await CarQuestionModel.findOne({ slug })
      .select({ _id: 0 })
      .maxTimeMS(5_000)
      .lean<CarQuestionDoc | null>()
    if (doc) {
      const { entries, names } = await loadCarQuestionIndex()
      const related = relatedCarQuestions(entries, doc)
      if (doc.kind === 'compare') {
        const page = await comparePage(doc)
        response = page && { ...page, related }
      } else if (doc.criteria && doc.summary) {
        const page = await searchPage({ ...doc, criteria: doc.criteria, summary: doc.summary })
        response = { ...page, modelName: carQuestionModelName(names, doc.criteria.model), related }
      }
    }
  } catch (error) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({
      statusCode: 503,
      statusMessage: 'The used-car question is temporarily unavailable',
      cause: error,
    })
  }
  if (!response) throw missing()
  setResponseHeader(event, 'cache-control', 'public, max-age=300, s-maxage=900')
  return response
})
