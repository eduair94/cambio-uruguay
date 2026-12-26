// GET /api/cars/modelos: los modelos con página propia, para /autos-usados-uruguay/precios.
import type { CarModelsIndexResponse } from '../../../utils/carModelPage'
import { loadCarModelsIndex } from '../../utils/carModels'

export default defineEventHandler(async (event): Promise<CarModelsIndexResponse> => {
  const index = await loadCarModelsIndex()
  if (!index.models.length) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({ statusCode: 503, statusMessage: 'Car models temporarily unavailable' })
  }
  setResponseHeader(event, 'cache-control', 'public, max-age=300, s-maxage=900')
  return index
})
