import { CarCatalogModel } from '../../models/CarCatalog'
import { CarPartListingModel } from '../../models/CarPartListing'
import { readCarPartsPreview } from '../../utils/carPartsPreview'
import { loadCarCatalogMeta } from '../../utils/cars'
import { connectDb } from '../../utils/db'
import { carsMatch, normalizeCarsQuery } from '../../../utils/cars'
import {
  carPartsMatch,
  carPartsNormalizeQuery,
  carPartsPiecePrices,
  carPartsStoredMatches,
  type CarPartPublicListing,
  type CarPartsSummary,
} from '../../../utils/carPartsDirectory'
import { multiFilterLabel, multiFilterList } from '../../../utils/multiFilter'

type Row = Pick<
  CarPartPublicListing,
  'brand' | 'piece' | 'condition' | 'priceUyu' | 'modelSlugs' | 'modelNames'
>

const FIELDS = {
  _id: 0,
  brand: 1,
  piece: 1,
  condition: 1,
  priceUyu: 1,
  modelSlugs: 1,
  modelNames: 1,
}

/** Los que muestra el directorio de autos con ese filtro: la misma cuenta que imprime su página. */
async function countCarsForSale(brand: string, model: string): Promise<number> {
  const meta = await loadCarCatalogMeta()
  if (!meta) return 0
  const match = carsMatch(normalizeCarsQuery({ brand, model }), new Date(), meta.freshDays)
  return CarCatalogModel.countDocuments(match).maxTimeMS(5_000)
}

/**
 * GET /api/repuestos/resumen?marca=chevrolet[&modelo=chevrolet-corsa][&anio=2008]: cuántas piezas hay
 * publicadas, qué se pide por cada una y cuántos autos de esa marca o modelo están en venta. Lo leen
 * las páginas de marca y las páginas de autos (components/cars/PartsForSale.vue). 404 si no hay nada.
 */
export default defineEventHandler(async (event): Promise<CarPartsSummary> => {
  const { marca, modelo, anio } = carPartsNormalizeQuery(getQuery(event) as Record<string, unknown>)
  if (!marca) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  const at = new Date().toISOString()
  const pieces = carPartsMatch(
    carPartsNormalizeQuery({ marca, modelo, anio: anio ? String(anio) : '' }),
    at
  )
  const whole = carPartsMatch(carPartsNormalizeQuery({ marca, modelo, tipo: 'vehiculos' }), at)

  const single = multiFilterList(modelo).length < 2

  let rows: Row[]
  let vehicles: Row[]
  let carsForSale: number
  const preview = await readCarPartsPreview()
  if (preview) {
    rows = preview.items.filter(row => carPartsStoredMatches(pieces, row))
    vehicles = preview.items.filter(row => carPartsStoredMatches(whole, row))
    carsForSale = single ? 12 : 0
  } else {
    try {
      await connectDb()
      ;[rows, vehicles, carsForSale] = await Promise.all([
        CarPartListingModel.find(pieces)
          .select(FIELDS)
          .maxTimeMS(8_000)
          .lean() as unknown as Promise<Row[]>,
        CarPartListingModel.find(whole)
          .select(FIELDS)
          .maxTimeMS(5_000)
          .lean() as unknown as Promise<Row[]>,
        // El directorio de autos filtra por un modelo: con varios no hay una página a la que mandar.
        single ? countCarsForSale(marca, modelo) : 0,
      ])
    } catch (error) {
      setResponseHeader(event, 'cache-control', 'no-store')
      throw createError({ statusCode: 503, statusMessage: 'Temporarily unavailable', cause: error })
    }
  }
  setResponseHeader(event, 'cache-control', 'public, max-age=600, s-maxage=3600')
  const named = rows[0] ?? vehicles[0]
  if (!named) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  // `modelNames` va en paralelo a `modelSlugs`.
  const names = new Map(
    [...rows, ...vehicles].flatMap(row =>
      row.modelSlugs.map((model, index) => [model, row.modelNames[index]] as const)
    )
  )
  const used = rows.filter(row => row.condition === 'usado').length
  return {
    brand: named.brand,
    brandSlug: marca,
    model: modelo ? multiFilterLabel(modelo, model => names.get(model) ?? model) : null,
    modelSlug: modelo || null,
    year: anio,
    total: rows.length,
    used,
    fresh: rows.length - used,
    vehicles: vehicles.length,
    pieces: carPartsPiecePrices(rows).slice(0, 40),
    carsForSale,
  }
})
