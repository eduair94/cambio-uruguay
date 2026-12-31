// Una página de /donde-abrir-un-restaurante-uruguay: los locales en alquiler y en venta con lo que se podría abrir en cada
// uno, buscados, filtrados y ordenados acá. Sin la foto del job, la lista vuelve vacía y `unavailable`, sin caché.
import { premisesList, premisesQuery, type PremisesResponse } from '../../../utils/negocioLocales'
import { readPremises } from '../../utils/negocioLocales'
import { negociosCacheControl } from '../../utils/negocios'

export default defineEventHandler(async (event): Promise<PremisesResponse> => {
  const document = await readPremises().catch(error => {
    console.warn('[locales] no se pudo leer', error)
    return null
  })
  setResponseHeader(event, 'cache-control', negociosCacheControl(!!document))
  return premisesList(document, premisesQuery(getQuery(event)))
})
