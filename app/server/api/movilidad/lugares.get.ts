// El buscador de direcciones de los mapas (el trayecto del asesor de bicicletas y monopatines, y el
// directorio de residenciales), sobre Photon / OpenStreetMap y, para las esquinas, Google. `?q=ejido 1234` busca; `?punto=lat,lng` nombra el punto que alguien tocó.
import { createIpRateLimit } from '../../utils/ipRateLimit'
import { TrayectoError, trayectoService } from '../../utils/trayecto'
import {
  parseTrayectoPunto,
  TRAYECTO_QUERY_MIN,
  type TrayectoLugaresResponse,
} from '../../../utils/trayecto'

const allowed = createIpRateLimit({ max: 60, windowMs: 60_000 })

export default defineEventHandler(async (event): Promise<TrayectoLugaresResponse> => {
  // Las direcciones son dato del visitante: fuera de la caché compartida.
  setResponseHeader(event, 'cache-control', 'no-store')
  const query = getQuery(event)
  const punto = parseTrayectoPunto(query.punto)
  const text =
    typeof query.q === 'string' ? query.q.normalize('NFC').trim().replace(/\s+/g, ' ') : ''
  if (!punto && (text.length < TRAYECTO_QUERY_MIN || text.length > 120))
    throw createError({ statusCode: 400, statusMessage: 'Invalid place query' })
  const ip = getRequestIP(event, { xForwardedFor: true }) || 'unknown'
  try {
    if (!allowed(ip, Date.now())) throw new TrayectoError(429)
    return {
      items: await (punto ? trayectoService.nombrar(punto) : trayectoService.buscar(text)),
    }
  } catch (error) {
    const statusCode = error instanceof TrayectoError ? error.statusCode : 503
    if (statusCode === 429) setResponseHeader(event, 'retry-after', '60')
    throw createError({ statusCode, statusMessage: 'Place search temporarily unavailable' })
  }
})
