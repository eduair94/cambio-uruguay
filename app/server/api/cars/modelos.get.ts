// GET /api/cars/modelos: los modelos con página propia y sus marcas, para /autos-usados-uruguay/precios.
import { carBrandSummary, type CarModelsIndexResponse } from '../../../utils/carBrandPage'
import { carModelsIndexed } from '../../../utils/carModelPage'
import { loadCarModelsIndex } from '../../utils/carModels'

export default defineEventHandler(async (event): Promise<CarModelsIndexResponse> => {
  const { generatedAt, models, brands } = await loadCarModelsIndex()
  if (!models.length) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({ statusCode: 503, statusMessage: 'Car models temporarily unavailable' })
  }
  setResponseHeader(event, 'cache-control', 'public, max-age=300, s-maxage=900')
  return { generatedAt, models: carModelsIndexed(models), brands: brands.map(carBrandSummary) }
})
