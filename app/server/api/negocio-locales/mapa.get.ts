// Todos los locales de una búsqueda de /donde-abrir-un-restaurante-uruguay, para el mapa: elegir uno no pide nada más.
import { premisesMap, type PremisesMapResponse, premisesQuery } from '../../../utils/negocioLocales'
import { readPremises } from '../../utils/negocioLocales'
import { negociosCacheControl } from '../../utils/negocios'

export default defineEventHandler(async (event): Promise<PremisesMapResponse> => {
  const document = await readPremises()
  if (!document) throw createError({ statusCode: 503, statusMessage: 'Sin datos por el momento' })
  setResponseHeader(event, 'cache-control', negociosCacheControl(true))
  return premisesMap(document, premisesQuery(getQuery(event)))
})
