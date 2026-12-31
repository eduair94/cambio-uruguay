// Todos los locales de una búsqueda de /donde-abrir-un-restaurante-uruguay, para el mapa: elegir uno no pide nada más.
// Mientras el job no publicó su primera foto el mapa va vacío y sin caché, como la lista; una base caída sigue siendo un error.
import { premisesMap, type PremisesMapResponse, premisesQuery } from '../../../utils/negocioLocales'
import { readPremises } from '../../utils/negocioLocales'
import { negociosCacheControl } from '../../utils/negocios'

export default defineEventHandler(async (event): Promise<PremisesMapResponse> => {
  const document = await readPremises()
  setResponseHeader(event, 'cache-control', negociosCacheControl(!!document))
  if (!document) return { items: [], total: 0 }
  return premisesMap(document, premisesQuery(getQuery(event)))
})
