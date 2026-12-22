// El comparador de modelos (/comparar-autos-usados-uruguay): arma las columnas de los modelos de la
// URL desde la tabla del asesor (caradvisorsnapshots). Sólo depende de QUÉ modelos y variantes se
// comparan: el año, el presupuesto y los km los resuelve la página con la misma función pura
// (utils/carCompare.ts), así el deslizador de presupuesto no vuelve a pedir nada.
import { normalizeCarCompareQuery, type CarCompareResponse } from '../../../utils/carCompare'
import { loadCarComparison } from '../../utils/carCompare'
import { loadCarAdvisor } from '../../utils/cars'

export default defineEventHandler(async (event): Promise<CarCompareResponse> => {
  const { picks } = normalizeCarCompareQuery(getQuery(event))
  let snapshot
  try {
    snapshot = await loadCarAdvisor()
    if (!snapshot) throw new Error('CAR_ADVISOR_PREPARING')
  } catch (error) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({
      statusCode: 503,
      statusMessage: 'The used-car comparison is temporarily unavailable',
      cause: error,
    })
  }
  const response = await loadCarComparison(snapshot, picks)
  setResponseHeader(event, 'cache-control', 'public, max-age=300, s-maxage=900')
  return response
})
