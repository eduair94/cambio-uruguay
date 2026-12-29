// Una página de la lista de un rubro, buscada, filtrada y ordenada acá; `zona` la limita a un lugar con
// página propia. Sin documento, o si la base no contesta, la lista vuelve vacía y `unavailable`, sin caché:
// un 500 convertiría «el job todavía no corrió» en una página rota.
import { type NegociosResponse, negociosList } from '../../../../utils/negocios'
import {
  negociosCacheControl,
  negociosRequest,
  publishedNegocios,
  readNegocios,
} from '../../../utils/negocios'

export default defineEventHandler(async (event): Promise<NegociosResponse> => {
  const { rubro, zone, query } = negociosRequest(event)
  const [snapshot, published] = await Promise.all([readNegocios(rubro), publishedNegocios()])
  setResponseHeader(event, 'cache-control', negociosCacheControl(!!snapshot))
  return negociosList(snapshot, rubro, zone, query, published)
})
