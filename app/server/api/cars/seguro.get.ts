import { carInsuranceSummary, type CarInsuranceSummary } from '../../../utils/carOwnership'
import { carMarketSlugValid } from '../../../utils/cars'
import { CarInsuranceAnswerModel } from '../../models/CarInsuranceAnswer'
import { connectDb } from '../../utils/db'

/** Una respuesta deja de contar al año: el seguro se renueva una vez por año. */
const MAX_AGE_DAYS = 365

/**
 * El rango que pagan los dueños de un modelo, por cobertura: sólo agregados (cuántos, en cuántos
 * departamentos y los cuartiles), y sólo con cinco o más. Nunca sale una respuesta suelta.
 */
export default defineEventHandler(async (event): Promise<{ items: CarInsuranceSummary[] }> => {
  const slug = String(getQuery(event).modelo || '')
  if (!carMarketSlugValid(slug))
    throw createError({ statusCode: 400, statusMessage: 'Falta el modelo' })
  try {
    await connectDb()
    const answers = await CarInsuranceAnswerModel.find({
      marketSlug: slug,
      updatedAt: { $gte: new Date(Date.now() - MAX_AGE_DAYS * 86_400_000) },
    })
      .select({ _id: 0, cover: 1, annualUyu: 1, department: 1 })
      .limit(1_000)
      .maxTimeMS(3_000)
      .lean()
    setResponseHeader(event, 'cache-control', 'public, max-age=300, s-maxage=600')
    return { items: carInsuranceSummary(answers) }
  } catch (error) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({
      statusCode: 503,
      statusMessage: 'Insurance answers are temporarily unavailable',
      cause: error,
    })
  }
})
