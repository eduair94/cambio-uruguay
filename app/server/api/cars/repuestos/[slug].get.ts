import { carMarketSlugValid } from '../../../../utils/cars'
import { publicPartsYear } from '../../../../utils/carParts'
import { CarPartsReportModel } from '../../../models/CarPartsReport'
import { connectDb } from '../../../utils/db'

/**
 * GET /api/cars/repuestos/<marketSlug>?year=2018 — los repuestos de un modelo y año para el bloque
 * «Repuestos» de la vista rápida y la ficha (components/cars/Parts.vue). Un documento por modelo en
 * `carpartsreports` (lo escribe currency-autos); sale sólo el año pedido, campo por campo.
 */
export default defineEventHandler(async event => {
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
  setResponseHeader(event, 'cache-control', 'public, max-age=600, s-maxage=3600')
  return out
})
