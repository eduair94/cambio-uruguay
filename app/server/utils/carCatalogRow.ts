// Un aviso de autos por su clave, esté en el catálogo de usados o en el de 0 km. La ficha, el desglose
// del costo, el comparador y el teléfono reciben una clave y no saben de cuál de los dos es.
import type { Model } from 'mongoose'
import type { PublicCarListing } from '../../utils/carsPublic'
import { CarCatalogModel, CarNewCatalogModel } from '../models/CarCatalog'

type Row = Record<string, unknown>
type Projection = Record<string, 0 | 1>

/** Con quién se compara un auto: un usado, con usados; un 0 km, con 0 km. */
export const carCatalogOf = (car: Pick<PublicCarListing, 'condition'>): Model<PublicCarListing> =>
  car.condition === 'new' ? CarNewCatalogModel : CarCatalogModel

/** Los usados primero: son cinco de cada seis avisos. Una clave está en uno solo. */
export async function findCarRow(
  key: string,
  projection: Projection,
  options: { seenSince?: string; maxTimeMS?: number } = {}
): Promise<Row | null> {
  for (const catalog of [CarCatalogModel, CarNewCatalogModel]) {
    const row = (await catalog
      .findOne({ key, ...(options.seenSince && { lastSeen: { $gte: options.seenSince } }) })
      .select(projection)
      .maxTimeMS(options.maxTimeMS ?? 5_000)
      .lean()) as Row | null
    if (row) return row
  }
  return null
}

/** Varios a la vez, de los dos catálogos. */
export async function findCarRows(keys: string[], projection: Projection): Promise<Row[]> {
  const sides = await Promise.all(
    [CarCatalogModel, CarNewCatalogModel].map(catalog =>
      catalog
        .find({ key: { $in: keys } })
        .select(projection)
        .limit(keys.length)
        .maxTimeMS(5_000)
        .lean()
    )
  )
  return sides.flat() as Row[]
}
