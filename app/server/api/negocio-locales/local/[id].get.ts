// Un local de /donde-abrir-un-restaurante-uruguay con las cuentas de un tipo de comida (`?tipo=`), para seguirlas en el
// navegador.
import type { PremiseDetail } from '../../../../utils/negocioLocales'
import { readPremise } from '../../../utils/negocioLocales'
import { negociosCacheControl } from '../../../utils/negocios'

export default defineEventHandler(async (event): Promise<PremiseDetail> => {
  const found = await readPremise(getRouterParam(event, 'id') ?? '', getQuery(event).tipo)
  if (!found)
    throw createError({ statusCode: 404, statusMessage: 'Ese local ya no está publicado' })
  setResponseHeader(event, 'cache-control', negociosCacheControl(true))
  return found
})
