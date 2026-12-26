// Los alquileres que ya no se ofrecen, leídos por el directorio de siempre: las mismas etapas y las
// mismas facetas sobre las copias, sin su memoria (la de lo publicado nunca se mezcla con ésta).
import { closedCopyModel } from '../models/ClosedCopies'
import { RentalMetaModel } from '../models/RentalMeta'
import { findClosedCopy } from './closedCopy'
import { closedClauses, scopedModel, type DirectorySource } from './closedDirectory'
import { publicRentalAdvertisers, rentalDetailStages } from './rentalDetail'
import {
  RENTAL_DIRECTORY_IO,
  createRentalDirectoryAggregate,
  createRentalDirectoryData,
  type RentalAggregateChain,
} from './rentalDirectoryData'
import {
  rentalGalleryProjection,
  withRentalGalleryPreviews,
  type RentalGalleryRow,
} from './rentalGalleryPreview'
import { createRentalMemo } from './rentalMemo'
import { loadRentalServiceZoneIds } from './rentalZoneServices'
import { closedScopeOf } from '../../utils/closedScope'
import {
  RENTAL_CLOSED_STALE_DAYS,
  rentalClosedRaw,
  withoutRentalAdvert,
} from '../../utils/rentalClosed'
import { normalizeRentalDirectoryParts } from '../../utils/rentalDirectoryParts'
import {
  RENTAL_COLLATION,
  buildRentalFilter,
  normalizeRentalQuery,
  type RentalPublicProperty,
  type RentalQuery,
  type RentalsResponse,
} from '../../utils/rentals'

type Raw = Record<string, unknown>

/** Lo que el pedido necesita además de sus filtros: la cotización y los barrios de los servicios. */
export async function closedRentalSearch(raw: Raw) {
  const query = normalizeRentalQuery(rentalClosedRaw(raw))
  const [meta, serviceZones] = await Promise.all([
    RentalMetaModel.findOne({ key: 'uy-rentals' }).select({ usdUyu: 1 }).lean(),
    query.servicios?.length ? loadRentalServiceZoneIds(query.servicios) : undefined,
  ])
  return { query, usdUyu: Number(meta?.usdUyu) || 0, serviceZones }
}

/** La consulta de estos filtros sobre las copias, para contar los filtros propios de su página. */
export async function closedRentalMatch(raw: Raw): Promise<Record<string, unknown>> {
  const { query, usdUyu, serviceZones } = await closedRentalSearch(raw)
  return buildRentalFilter(query, RENTAL_CLOSED_STALE_DAYS, usdUyu, serviceZones).filter
}

/** `/api/rentals` sobre las copias. `parts=items|facets` contesta sólo su mitad, como la otra. */
export async function closedRentalsResponse(
  raw: Raw,
  { model, sort }: Required<DirectorySource>
): Promise<RentalsResponse> {
  const query = normalizeRentalQuery(rentalClosedRaw(raw))
  const parts = normalizeRentalDirectoryParts(raw.parts)
  const data = createRentalDirectoryData({
    aggregate: createRentalDirectoryAggregate(
      pipeline => model.aggregate(pipeline as any[]) as unknown as RentalAggregateChain
    ),
    memo: createRentalMemo({ enabled: () => false }),
    io: { ...RENTAL_DIRECTORY_IO, loadDeals: async () => ({ order: [], byRow: new Map() }) },
    staleDays: RENTAL_CLOSED_STALE_DAYS,
    sort,
  })
  const { inputs, meta } = await data.load(query)
  const [page, counts] = await Promise.all([
    parts === 'facets' ? null : data.page(inputs, []),
    parts === 'items' ? null : data.facets(inputs, []),
  ])
  const found = page?.items ?? []
  // Como en el directorio: sin esta lectura cada tarjeta queda con su portada.
  const galleries = found.length
    ? await model
        .find({ key: { $in: found.map(property => property.key) } })
        .select(rentalGalleryProjection)
        .lean<RentalGalleryRow[]>()
        .catch(() => [])
    : []
  return {
    meta,
    coverage: null,
    items: withRentalGalleryPreviews(found, galleries).map(publicRentalAdvertisers),
    total: page?.total ?? counts?.total ?? 0,
    page: query.page,
    perPage: query.perPage,
    medianUyu: counts?.medianUyu ?? 0,
    facets: counts?.facets ?? {
      departments: [],
      neighborhoods: [],
      types: [],
      sources: [],
      priceMaxUyu: 0,
    },
  }
}

/** Las copias con los filtros propios de su página: las lee su mapa. */
export const closedRentalsModel = (raw: Raw) =>
  scopedModel(closedCopyModel('alquileres'), closedClauses(closedScopeOf(raw), Date.now()))

/** UNA vivienda que ya no se ofrece, con los mismos campos que su ficha publicada; null si no hay copia. */
export async function findClosedRental(
  key: string,
  query: RentalQuery,
  usdUyu: number
): Promise<RentalPublicProperty | null> {
  const copy = await findClosedCopy('alquileres', key, { _id: 0, key: 1 })
  if (!copy) return null
  const [property] = await closedCopyModel('alquileres')
    .aggregate<RentalPublicProperty>(
      rentalDetailStages(key, query, RENTAL_CLOSED_STALE_DAYS, usdUyu) as any[]
    )
    .option({ maxTimeMS: 5_000 })
    .collation(RENTAL_COLLATION)
  if (!property) return null
  const { closed } = copy
  const row = publicRentalAdvertisers(property)
  return { ...(closed.state === 'removed' ? withoutRentalAdvert(row) : row), closed }
}
