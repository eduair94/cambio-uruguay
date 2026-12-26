// Qué auto conviene para revender (/mejores-autos-para-revender-uruguay). Lo calcula el job de autos
// en cada corrida (carresalesnapshots); acá sólo se sirve.
import { loadCarResale } from '../../utils/cars'

export default defineEventHandler(async event => {
  try {
    const snapshot = await loadCarResale()
    if (!snapshot) throw new Error('CAR_RESALE_PREPARING')
    setResponseHeader(event, 'cache-control', 'public, max-age=300, s-maxage=900')
    return snapshot
  } catch (error) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({
      statusCode: 503,
      statusMessage: 'The resale figures are temporarily unavailable',
      cause: error,
    })
  }
})
