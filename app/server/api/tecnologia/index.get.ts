import {
  TECNOLOGIA_FRESH_DAYS_FALLBACK,
  TECNOLOGIA_META_ID,
  TECNOLOGIA_PER_PAGE,
  TECNOLOGIA_ROW_PROJECTION,
  isTecnologiaCategory,
  tecnologiaCoverageOf,
  tecnologiaEmptyFacets,
  tecnologiaEmptyList,
  tecnologiaFacetSpecs,
  tecnologiaLabelFacet,
  tecnologiaListInMemory,
  tecnologiaListMatch,
  tecnologiaMatch,
  tecnologiaNormalizeQuery,
  tecnologiaRangeCounts,
  tecnologiaSortSpec,
  type TecnologiaListResponse,
  type TecnologiaMetaDoc,
  type TecnologiaPublicListing,
} from '../../../utils/tecnologia'
import { computerFacetPipeline } from '../../../utils/computadoras'
import { TecnologiaListingModel } from '../../models/TecnologiaListing'
import { TecnologiaMetaModel } from '../../models/TecnologiaMeta'
import { connectDb } from '../../utils/db'
import { withFacebookCovers } from '../../utils/facebookCovers'
import { readTecnologiaPreview } from '../../utils/tecnologiaPreview'

/**
 * The adverts of one technology directory (`?categoria=consola`), filtered and paged.
 *
 * As in `/api/cortacesped`: the freshness window comes from the run, a database failure answers the
 * empty shape with `unavailable` and is never cached, and a base without a run says `preparing`.
 */
export default defineEventHandler(async (event): Promise<TecnologiaListResponse> => {
  const raw = getQuery(event) as Record<string, unknown>
  if (!isTecnologiaCategory(raw.categoria))
    throw createError({ statusCode: 400, statusMessage: 'Categoría desconocida' })
  const category = raw.categoria
  const query = tecnologiaNormalizeQuery(raw, category)
  const today = new Date().toISOString().slice(0, 10)

  const preview = await readTecnologiaPreview()
  if (preview) {
    setResponseHeader(event, 'cache-control', 'no-store')
    const day = preview.meta?.generatedAt.slice(0, 10) ?? today
    return tecnologiaListInMemory(preview.items, preview.meta, query, day)
  }

  try {
    await connectDb()
    const meta = (await TecnologiaMetaModel.findOne({ key: TECNOLOGIA_META_ID })
      .select({ _id: 0, createdAt: 0, updatedAt: 0, __v: 0 })
      .maxTimeMS(5_000)
      .lean()) as TecnologiaMetaDoc | null
    const coverage = tecnologiaCoverageOf(meta, category)
    const freshDays = coverage?.freshDays ?? TECNOLOGIA_FRESH_DAYS_FALLBACK
    const listMatch = tecnologiaListMatch(query, today, freshDays)

    const [total, rows, grouped, ranges] = await Promise.all([
      TecnologiaListingModel.countDocuments(listMatch).maxTimeMS(10_000),
      TecnologiaListingModel.find(listMatch)
        .select(TECNOLOGIA_ROW_PROJECTION)
        .sort(tecnologiaSortSpec(query.orden))
        .skip((query.pagina - 1) * TECNOLOGIA_PER_PAGE)
        .limit(TECNOLOGIA_PER_PAGE)
        .maxTimeMS(10_000)
        .lean(),
      Promise.all(
        tecnologiaFacetSpecs(query).map(async ({ name, field, labelField, limit, match }) => ({
          name,
          rows: await TecnologiaListingModel.aggregate(
            computerFacetPipeline(
              tecnologiaMatch(match, today, freshDays),
              field,
              limit,
              labelField
            ) as never[]
          ).option({ maxTimeMS: 10_000 }),
        }))
      ),
      Promise.all(
        tecnologiaRangeCounts(query).map(async ({ name, value, label, match }) => ({
          name,
          value,
          label,
          count: await TecnologiaListingModel.countDocuments(
            tecnologiaMatch(match, today, freshDays)
          ).maxTimeMS(10_000),
        }))
      ),
    ])
    const facets = tecnologiaEmptyFacets()
    for (const { name, rows: found } of grouped)
      facets[name] = tecnologiaLabelFacet(name, category, found)
    for (const { name, ...option } of ranges) facets[name].push(option)

    setResponseHeader(
      event,
      'cache-control',
      'public, max-age=600, s-maxage=600, stale-while-revalidate=86400'
    )
    return {
      status: meta ? 'ok' : 'preparing',
      total,
      page: query.pagina,
      perPage: TECNOLOGIA_PER_PAGE,
      items: await withFacebookCovers(rows as unknown as TecnologiaPublicListing[], {
        link: 'url',
        photo: 'image',
      }),
      facets,
      coverage,
    }
  } catch {
    setResponseHeader(event, 'cache-control', 'no-store')
    return tecnologiaEmptyList(query, 'unavailable')
  }
})
