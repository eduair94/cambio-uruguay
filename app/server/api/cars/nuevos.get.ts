import type { CarNewModelsResponse } from '../../../utils/carNewModels'
import { loadCarNewCatalogMeta } from '../../utils/cars'

/** Los modelos que se venden 0 km y lo que piden por el usado de pocos años (/autos-0km-uruguay). */
export default defineEventHandler(async (event): Promise<CarNewModelsResponse> => {
  try {
    const meta = await loadCarNewCatalogMeta()
    setResponseHeader(event, 'cache-control', 'public, max-age=300, s-maxage=600')
    return {
      generatedAt: meta?.generatedAt ?? null,
      lastReadAt: meta?.lastReadAt ?? null,
      listings: meta?.listings ?? 0,
      models: meta?.models ?? [],
    }
  } catch (error) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({
      statusCode: 503,
      statusMessage: 'New cars temporarily unavailable',
      cause: error,
    })
  }
})
