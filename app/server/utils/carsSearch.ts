// La lista y las facetas del directorio de autos sobre uno o los dos catálogos: usados
// (`carcatalog`), 0 km (`carnewcatalog`) o los dos juntos. Van en colecciones aparte para que
// ninguna otra lectura de usados vea un 0 km; acá, y sólo acá, se juntan.
import type { Model } from 'mongoose'
import {
  CARS_PER_PAGE,
  carsMatch,
  carsSort,
  carsSortField,
  type CarFacet,
  type CarsQuery,
} from '../../utils/cars'
import { mergeCarFacets } from '../../utils/carFacets'
import type { PublicCarListing } from '../../utils/carsPublic'
import { CarCatalogModel, CarNewCatalogModel } from '../models/CarCatalog'
import { carListingProjection } from './cars'
import type { DirectorySource } from './closedDirectory'

const MAX_TIME_MS = 10_000
type Row = Record<string, unknown>
type Match = Record<string, unknown>
type Catalog = Model<PublicCarListing>

/** Los catálogos de una búsqueda, el de usados primero; `model` los reemplaza (lo que ya no se ofrece). */
function catalogsOf(query: Pick<CarsQuery, 'estado'>, model?: DirectorySource['model']): Catalog[] {
  if (model) return [model]
  if (query.estado === '0km') return [CarNewCatalogModel]
  return query.estado === 'todos' ? [CarCatalogModel, CarNewCatalogModel] : [CarCatalogModel]
}

/** Los avisos que entran en la lista: los filtros, y el dato por el que se ordena. */
export function carsListMatch(query: CarsQuery, now: Date, freshDays: number): Match {
  const match = carsMatch(query, now, freshDays)
  // "Menos kilómetros" must not lead with adverts whose km we refused to publish, nor any other
  // ascending order with the cars that lack its figure: a missing one would sort first.
  const sortField = carsSortField(query)
  if (sortField) match[sortField] = { ...((match[sortField] as object) || {}), $ne: null }
  return match
}

/** El total y la página de avisos, con el orden de la consulta o el de `source`. */
export async function searchCars(
  query: CarsQuery,
  now: Date,
  freshDays: number,
  { model, sort }: DirectorySource = {}
): Promise<{ total: number; rows: Row[] }> {
  const match = carsListMatch(query, now, freshDays)
  const catalogs = catalogsOf(query, model)
  const [counts, rows] = await Promise.all([
    Promise.all(catalogs.map(catalog => catalog.countDocuments(match).maxTimeMS(MAX_TIME_MS))),
    pageRows(catalogs, match, query.page, sort ?? carsSort(query)),
  ])
  return { total: counts.reduce((sum, count) => sum + count, 0), rows }
}

async function pageRows(
  catalogs: Catalog[],
  match: Match,
  page: number,
  sort: Record<string, 1 | -1>
): Promise<Row[]> {
  const skip = (page - 1) * CARS_PER_PAGE
  const [first, second] = catalogs
  if (!second)
    return (await first!
      .find(match)
      .select(carListingProjection)
      .sort(sort)
      .skip(skip)
      .limit(CARS_PER_PAGE)
      .maxTimeMS(MAX_TIME_MS)
      .lean()) as Row[]
  // Cada lado aporta a lo sumo las filas hasta esta página: el orden final mira esas dos puntas y no
  // los 25.000 avisos.
  const side = [
    { $match: match },
    { $sort: sort },
    { $limit: skip + CARS_PER_PAGE },
    { $project: carListingProjection },
  ]
  return first!
    .aggregate<Row>([
      ...side,
      { $unionWith: { coll: second.collection.name, pipeline: side } },
      { $sort: sort },
      { $skip: skip },
      { $limit: CARS_PER_PAGE },
    ])
    .option({ maxTimeMS: MAX_TIME_MS })
}

/** Las opciones de un filtro con cuántos avisos tiene cada una, de la más grande a la más chica. */
export async function carsFacet(
  query: Pick<CarsQuery, 'estado'>,
  match: Match,
  slugField: string,
  nameField: string,
  limit: number,
  model?: DirectorySource['model'],
  /** El campo es una lista: el aviso cuenta una vez en cada valor. */
  list = false
): Promise<CarFacet[]> {
  const sides = await Promise.all(
    catalogsOf(query, model).map(catalog =>
      catalog
        .aggregate<{ _id: string; name: string; count: number }>([
          { $match: match },
          ...(list ? [{ $unwind: `$${slugField}` }] : []),
          {
            $group: { _id: `$${slugField}`, name: { $first: `$${nameField}` }, count: { $sum: 1 } },
          },
          // Los autos sin el dato son un grupo más: sin sacarlo acá ocupa un lugar del tope y deja
          // afuera a la opción con menos autos.
          { $match: { _id: { $nin: [null, ''] } } },
        ])
        .option({ maxTimeMS: MAX_TIME_MS })
    )
  )
  return mergeCarFacets(
    sides.map(rows =>
      rows.map(row => ({ slug: String(row._id), name: String(row.name), count: row.count }))
    )
  ).slice(0, limit)
}
