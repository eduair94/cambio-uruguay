// Una página del directorio de residenciales, buscada, filtrada y ordenada acá; `zona` la limita a una de
// las zonas con página propia. El documento entero (unas 760 fichas) lo deja el job semanal
// `currency-residenciales`. Sin él, o si la base no contesta, la lista vuelve vacía y `unavailable`, sin
// caché: un 500 convertiría «el job todavía no corrió» en una página rota.
import {
  type ResidencialesResponse,
  residencialZone,
  residencialesList,
  residencialesNormalizeQuery,
} from '../../../utils/residenciales'
import { readResidenciales, residencialesCacheControl } from '../../utils/residenciales'

export default defineEventHandler(async (event): Promise<ResidencialesResponse> => {
  const raw = getQuery(event)
  const zone = residencialZone(raw.zona)
  if (raw.zona && !zone) throw createError({ statusCode: 404, statusMessage: 'Zona desconocida' })
  const document = await readResidenciales()
  setResponseHeader(event, 'cache-control', residencialesCacheControl(!!document))
  return residencialesList(document, zone, residencialesNormalizeQuery(zone, raw))
})
