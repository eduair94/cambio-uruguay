// El mapa de un rubro: la misma búsqueda que su lista, entera, para dibujar un punto por negocio. Un rubro
// recién sumado, que su job todavía no leyó, es un mapa vacío que no se guarda: la lista ya dice por qué.
// Si la base no contesta es un 503, y el mapa ofrece reintentar en vez de decir que no hay ninguno.
import { createError } from 'h3'
import { type NegociosMapResponse, negociosMap, negociosUnread } from '../../../../utils/negocios'
import {
  negociosCacheControl,
  negociosRequest,
  publishedNegocios,
  readNegocios,
} from '../../../utils/negocios'

export default defineEventHandler(async (event): Promise<NegociosMapResponse> => {
  const { rubro, zone, query } = negociosRequest(event)
  const snapshot = await readNegocios(rubro)
  if (!snapshot && !negociosUnread(await publishedNegocios(), rubro))
    throw createError({ statusCode: 503, statusMessage: 'Sin datos por el momento' })
  setResponseHeader(event, 'cache-control', negociosCacheControl(!!snapshot))
  return negociosMap(snapshot, rubro, zone, query)
})
