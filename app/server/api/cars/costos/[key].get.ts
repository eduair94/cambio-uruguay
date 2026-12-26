import type { CarInsightCosts } from '../../../../utils/carInsight'
import { carKeyValid, type CarListing } from '../../../../utils/cars'
import { findCarRow, findClosedCar } from '../../../utils/carCatalogRow'
import { loadCarCosts } from '../../../utils/carInsight'
import { carListingProjection, publicCarRow } from '../../../utils/cars'
import { connectDb } from '../../../utils/db'

/** El desglose del costo de una tarjeta (components/cars/CostPanel.vue): los `costs` de la ficha y nada más. */
export default defineEventHandler(async (event): Promise<{ costs: CarInsightCosts | null }> => {
  const key = String(getRouterParam(event, 'key') || '')
  if (!carKeyValid(key)) throw createError({ statusCode: 404, statusMessage: 'Advert not found' })
  let car: CarListing | null
  let costs: CarInsightCosts | null = null
  try {
    await connectDb()
    const row = await findCarRow(key, carListingProjection)
    car = row ? publicCarRow(row) : await findClosedCar(key, carListingProjection)
    if (car) costs = await loadCarCosts(car)
  } catch (error) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({
      statusCode: 503,
      statusMessage: 'Advert temporarily unavailable',
      cause: error,
    })
  }
  if (!car) throw createError({ statusCode: 404, statusMessage: 'Advert not found' })
  setResponseHeader(event, 'cache-control', 'public, max-age=60, s-maxage=120')
  return { costs }
})
