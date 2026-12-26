import type { H3Event } from 'h3'
import { CortacespedListingModel } from '../models/CortacespedListing'
import { CortacespedMetaModel } from '../models/CortacespedMeta'
import type { DirectorySource } from './closedDirectory'
import { connectDb } from './db'
import { withFacebookCovers } from './facebookCovers'
import { cortacespedPreviewToday, readCortacespedPreview } from './cortacespedPreview'
import {
  CORTACESPED_CUT_RANGES,
  CORTACESPED_EMPTY_FACETS,
  CORTACESPED_FACET_SPECS,
  CORTACESPED_FRESH_DAYS_FALLBACK,
  CORTACESPED_META_ID,
  CORTACESPED_PER_PAGE,
  CORTACESPED_ROW_PROJECTION,
  cortacespedCoverageOf,
  cortacespedCutFacet,
  cortacespedEmptyList,
  cortacespedFacetPipeline,
  cortacespedLabelFacet,
  cortacespedListInMemory,
  cortacespedListMatch,
  cortacespedMatch,
  cortacespedNormalizeQuery,
  cortacespedSortSpec,
  type CortacespedCutRange,
  type CortacespedFacets,
  type CortacespedListResponse,
  type CortacespedMetaDoc,
  type CortacespedPublicListing,
} from '../../utils/cortacesped'

/**
 * El listado de `/cortadoras-de-cesped-uruguay`: un AVISO por fila, con filtros y paginado.
 *
 * Las mismas tres decisiones que `/api/computadoras` y `/api/motos`:
 *
 * 1. **La ventana de frescura sale de la corrida** (`meta.freshDays`), no de una constante de acá.
 * 2. **Un fallo de base no es un 404 ni un 500**: la forma vacía con `status: 'unavailable'` y
 *    `cache-control: no-store`, así un parpadeo de Mongo no queda cacheado diez minutos.
 * 3. **Sin documento de corrida, `status: 'preparing'`**: la página dice «el relevamiento está
 *    arrancando», no «no hay cortadoras».
 *
 * Qué cumple cada filtro lo define UNA función (`cortacespedMatch`), la misma que evalúa en memoria
 * la vista previa de dev.
 */
export async function cortacespedListResponse(
  event: H3Event,
  raw: Record<string, unknown>,
  { model = CortacespedListingModel, sort }: DirectorySource = {}
): Promise<CortacespedListResponse> {
  const query = cortacespedNormalizeQuery(raw)

  if (import.meta.dev && process.env.CORTACESPED_PREVIEW_FILE) {
    setResponseHeader(event, 'cache-control', 'no-store')
    try {
      const file = await readCortacespedPreview()
      if (file)
        return cortacespedListInMemory(file.items, file.meta, query, cortacespedPreviewToday(file))
    } catch {
      return cortacespedEmptyList(query, 'unavailable')
    }
  }

  const today = new Date().toISOString().slice(0, 10)
  try {
    await connectDb()
    const metaDoc = (await CortacespedMetaModel.findOne({ key: CORTACESPED_META_ID })
      .select({ _id: 0, uncovered: 0, createdAt: 0, updatedAt: 0, __v: 0 })
      .maxTimeMS(5_000)
      .lean()) as unknown as CortacespedMetaDoc | null
    // `cortacespedCoverageOf` deja de cada fuente sólo si anduvo y cuántos avisos trajo, nunca su nota.
    const coverage = cortacespedCoverageOf(metaDoc)
    const freshDays = coverage?.freshDays ?? CORTACESPED_FRESH_DAYS_FALLBACK
    const listMatch = cortacespedListMatch(query, today, freshDays)

    const facetRows = (spec: (typeof CORTACESPED_FACET_SPECS)[number]) =>
      model
        .aggregate(
          cortacespedFacetPipeline(
            cortacespedMatch(spec.relax(query), today, freshDays),
            spec.field,
            spec.limit,
            spec.labelField
          ) as never[]
        )
        .option({ maxTimeMS: 10_000 })

    const cuts = Object.keys(CORTACESPED_CUT_RANGES) as CortacespedCutRange[]
    const [total, items, facetResults, cutCounts] = await Promise.all([
      model.countDocuments(listMatch).maxTimeMS(10_000),
      model
        .find(listMatch)
        .select(CORTACESPED_ROW_PROJECTION)
        .sort(sort ?? cortacespedSortSpec(query.orden))
        .skip((query.pagina - 1) * CORTACESPED_PER_PAGE)
        .limit(CORTACESPED_PER_PAGE)
        .maxTimeMS(10_000)
        .lean(),
      // Cada faceta se guarda por su NOMBRE, nunca por su posición en un arreglo desestructurado.
      Promise.all(
        CORTACESPED_FACET_SPECS.map(async spec => ({ spec, rows: await facetRows(spec) }))
      ),
      Promise.all(
        cuts.map(corte =>
          model
            .countDocuments(cortacespedMatch({ ...query, corte }, today, freshDays))
            .maxTimeMS(10_000)
        )
      ),
    ])

    const facets: CortacespedFacets = { ...CORTACESPED_EMPTY_FACETS }
    for (const { spec, rows } of facetResults)
      facets[spec.name] = cortacespedLabelFacet(spec.name, rows)
    facets.cuts = cortacespedCutFacet(cutCounts)

    setResponseHeader(
      event,
      'cache-control',
      'public, max-age=600, s-maxage=600, stale-while-revalidate=86400'
    )
    return {
      status: metaDoc ? 'ok' : 'preparing',
      generatedAt: coverage?.generatedAt ?? '',
      total,
      page: query.pagina,
      perPage: CORTACESPED_PER_PAGE,
      items: await withFacebookCovers((items ?? []) as unknown as CortacespedPublicListing[], {
        link: 'url',
        photo: 'image',
      }),
      facets,
      coverage,
    }
  } catch {
    setResponseHeader(event, 'cache-control', 'no-store')
    return cortacespedEmptyList(query, 'unavailable')
  }
}
