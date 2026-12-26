import type { H3Event } from 'h3'
import { CarPartListingModel } from '../models/CarPartListing'
import { CarPartMetaModel } from '../models/CarPartMeta'
import { readCarPartsPreview } from './carPartsPreview'
import type { DirectorySource } from './closedDirectory'
import { connectDb } from './db'
import { withFacebookCovers } from './facebookCovers'
import type { ComputerFacetRow } from '../../utils/computadoras'
import {
  CAR_PARTS_PER_PAGE,
  CAR_PARTS_ROW_PROJECTION,
  carPartsCoverageOf,
  carPartsEmptyFacets,
  carPartsEmptyList,
  carPartsFacetPipeline,
  carPartsFacetSpecs,
  carPartsLabelFacet,
  carPartsListInMemory,
  carPartsListMatch,
  carPartsNormalizeQuery,
  carPartsPublicRow,
  carPartsSortSpec,
  type CarPartMetaDoc,
  type CarPartPublicListing,
  type CarPartsListResponse,
} from '../../utils/carPartsDirectory'

/**
 * El listado de `/repuestos-de-autos-uruguay`: un aviso por fila, con filtros y paginado. Las reglas
 * de los demás directorios de avisos: sin documento de corrida es `preparing` y no «no hay
 * repuestos», y una base que no contesta es `unavailable` sin caché, nunca un 404 ni un 500.
 *
 * Qué cumple cada filtro lo define `carPartsMatch` (utils/carPartsDirectory.ts), la misma función
 * que evalúa en memoria la vista previa de dev.
 */
export async function carPartsListResponse(
  event: H3Event,
  raw: Record<string, unknown>,
  { model = CarPartListingModel, sort }: DirectorySource = {}
): Promise<CarPartsListResponse> {
  const query = carPartsNormalizeQuery(raw)
  const now = new Date()
  const at = now.toISOString()

  if (import.meta.dev && process.env.REPUESTOS_PREVIEW_FILE) {
    setResponseHeader(event, 'cache-control', 'no-store')
    const file = await readCarPartsPreview()
    if (file) return carPartsListInMemory(file.items, file.meta, query, at)
  }

  try {
    await connectDb()
    const match = carPartsListMatch(query, at)
    const [meta, total, rows, facetRows] = await Promise.all([
      CarPartMetaModel.findOne({ docId: 'public' }, { _id: 0 }).maxTimeMS(5_000).lean(),
      model.countDocuments(match).maxTimeMS(10_000),
      model
        .find(match)
        .select(CAR_PARTS_ROW_PROJECTION)
        .sort(sort ?? carPartsSortSpec(query.orden))
        .skip((query.pagina - 1) * CAR_PARTS_PER_PAGE)
        .limit(CAR_PARTS_PER_PAGE)
        .maxTimeMS(10_000)
        .lean(),
      Promise.all(
        carPartsFacetSpecs(query).map(async spec => ({
          name: spec.name,
          rows: await model
            .aggregate<ComputerFacetRow>(carPartsFacetPipeline(query, spec, at) as never[])
            .option({ maxTimeMS: 10_000 }),
        }))
      ),
    ])
    const facets = carPartsEmptyFacets()
    for (const facet of facetRows) facets[facet.name] = carPartsLabelFacet(facet.name, facet.rows)
    const coverage = carPartsCoverageOf(meta as unknown as CarPartMetaDoc | null)
    setResponseHeader(
      event,
      'cache-control',
      'public, max-age=600, s-maxage=600, stale-while-revalidate=86400'
    )
    return {
      status: coverage ? 'ok' : 'preparing',
      generatedAt: coverage?.generatedAt ?? '',
      total,
      page: query.pagina,
      perPage: CAR_PARTS_PER_PAGE,
      items: await withFacebookCovers(
        (rows as unknown as CarPartPublicListing[]).map(row =>
          carPartsPublicRow(row, now.getTime())
        ),
        { link: 'url', photo: 'image' }
      ),
      facets,
      coverage,
    }
  } catch {
    setResponseHeader(event, 'cache-control', 'no-store')
    return carPartsEmptyList(query, 'unavailable')
  }
}
