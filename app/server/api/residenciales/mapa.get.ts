// Los residenciales de una búsqueda que tienen punto, enteros (unos 660 como mucho): elegir uno en el mapa
// o verlo en la lista del costado no pide nada más.
import {
  type ResidencialesMapResponse,
  residencialZone,
  residencialesMap,
  residencialesNormalizeQuery,
} from '../../../utils/residenciales'
import { readResidenciales, residencialesCacheControl } from '../../utils/residenciales'

export default defineEventHandler(async (event): Promise<ResidencialesMapResponse> => {
  const raw = getQuery(event)
  const zone = residencialZone(raw.zona)
  if (raw.zona && !zone) throw createError({ statusCode: 404, statusMessage: 'Zona desconocida' })
  const document = await readResidenciales()
  if (!document) throw createError({ statusCode: 503, statusMessage: 'Sin datos por el momento' })
  setResponseHeader(event, 'cache-control', residencialesCacheControl(true))
  return residencialesMap(document, zone, residencialesNormalizeQuery(zone, raw))
})
