// Todos los negocios de una búsqueda, cada uno con lo que dibuja su tarjeta (hasta unos miles, 100 KB comprimidos): elegir uno en
// el mapa o verlo en la lista del costado no pide nada más.
import { type NegociosMapResponse, negociosMap } from '../../../../utils/negocios'
import { negociosCacheControl, negociosRequest, readNegocios } from '../../../utils/negocios'

export default defineEventHandler(async (event): Promise<NegociosMapResponse> => {
  const { rubro, zone, query } = negociosRequest(event)
  const snapshot = await readNegocios(rubro)
  if (!snapshot) throw createError({ statusCode: 503, statusMessage: 'Sin datos por el momento' })
  setResponseHeader(event, 'cache-control', negociosCacheControl(true))
  return negociosMap(snapshot, rubro, zone, query)
})
