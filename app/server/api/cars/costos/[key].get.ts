import type { CarInsightCosts } from '../../../../utils/carInsight'
import { carKeyValid } from '../../../../utils/cars'
import { CarCatalogModel } from '../../../models/CarCatalog'
import { loadCarCosts } from '../../../utils/carInsight'
import { carListingProjection, publicCarRow } from '../../../utils/cars'
import { connectDb } from '../../../utils/db'

/** El desglose del costo de una tarjeta (components/cars/CostPanel.vue): los `costs` de la ficha y nada más. */
export default defineEventHandler(async (event): Promise<{ costs: CarInsightCosts | null }> => {
  const key = String(getRouterParam(event, 'key') || '')
  if (!carKeyValid(key)) throw createError({ statusCode: 404, statusMessage: 'Advert not found' })
  let row: Record<string, unknown> | null
  let costs: CarInsightCosts | null = null
  try {
    await connectDb()
    row = (await CarCatalogModel.findOne({ key })
      .select(carListingProjection)
      .maxTimeMS(5_000)
      .lean()) as Record<string, unknown> | null
    if (row) costs = await loadCarCosts(publicCarRow(row))
  } catch (error) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({
      statusCode: 503,
      statusMessage: 'Advert temporarily unavailable',
      cause: error,
    })
  }
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Advert not found' })
  setResponseHeader(event, 'cache-control', 'public, max-age=60, s-maxage=120')
  return { costs }
})
