import { carMarketSlugValid } from '../../../../utils/cars'
import {
  CAR_PARTS_USED_SEARCH,
  carPartsUsedOffers,
  publicPartsYear,
  type CarPartUsedOffer,
  type CarPartsYearResponse,
} from '../../../../utils/carParts'
import { carPartsMatch, carPartsNormalizeQuery } from '../../../../utils/carPartsDirectory'
import { CarPartListingModel } from '../../../models/CarPartListing'
import { CarPartsReportModel } from '../../../models/CarPartsReport'
import { connectDb } from '../../../utils/db'

/** Las usadas de ese modelo que sirven para ese año o no dicen el año, como las muestra el directorio. */
async function usedOffers(slug: string, year: number): Promise<CarPartUsedOffer[]> {
  const pieces = [...new Set(Object.values(CAR_PARTS_USED_SEARCH).map(search => search.pieza))]
  const query = carPartsNormalizeQuery({
    anio: String(year),
    estado: 'usado',
    pieza: pieces.join(','),
  })
  // El modelo entra aparte: el normalizador lo exige dentro de su marca, y acá ya viene validado.
  const match = carPartsMatch({ ...query, modelo: slug }, new Date().toISOString())
  const rows = await CarPartListingModel.find(match)
    .select({ _id: 0, piece: 1, position: 1, priceUyu: 1 })
    .maxTimeMS(3_000)
    .lean()
  return carPartsUsedOffers(rows)
}

/**
 * GET /api/cars/repuestos/<marketSlug>?year=2018 — los repuestos de un modelo y año para el bloque
 * «Repuestos» de la vista rápida y la ficha (components/cars/Parts.vue). Un documento por modelo en
 * `carpartsreports` (lo escribe currency-autos); sale sólo el año pedido, campo por campo. `used` suma lo que
 * se vende hoy en /repuestos-de-autos-uruguay.
 */
export default defineEventHandler(async (event): Promise<CarPartsYearResponse> => {
  const slug = String(getRouterParam(event, 'slug') || '')
  const year = Number(getQuery(event).year)
  if (!carMarketSlugValid(slug) || !Number.isInteger(year) || year < 1950 || year > 2100)
    throw createError({ statusCode: 404, statusMessage: 'Not found' })
  let doc: unknown
  try {
    await connectDb()
    doc = await CarPartsReportModel.findOne({ marketSlug: slug }, { _id: 0 })
      .maxTimeMS(5_000)
      .lean()
  } catch (error) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({ statusCode: 503, statusMessage: 'Temporarily unavailable', cause: error })
  }
  const out = publicPartsYear(doc, year)
  if (!out) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  // Sin los usados la tabla sigue sirviendo, pero esa respuesta a medias no se guarda una hora.
  const used = await usedOffers(slug, year).catch(error => {
    console.warn('[cars/repuestos] usados no disponibles:', (error as Error)?.message)
    return null
  })
  setResponseHeader(
    event,
    'cache-control',
    used ? 'public, max-age=600, s-maxage=3600' : 'no-store'
  )
  return { ...out, used: used ?? [] }
})
