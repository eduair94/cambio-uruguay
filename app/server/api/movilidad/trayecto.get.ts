// La ruta entre dos puntos del mapa para el asesor de bicicletas y monopatines: kilómetros de ida y
// subidas. `?desde=lat,lng&hasta=lat,lng`. Ver server/utils/trayecto.ts (de dónde sale) y
// utils/trayecto.ts (la regla de las subidas).
import { createIpRateLimit } from '../../utils/ipRateLimit'
import { TrayectoError, trayectoService } from '../../utils/trayecto'
import { parseTrayectoPunto, type TrayectoResponse } from '../../../utils/trayecto'

const allowed = createIpRateLimit({ max: 40, windowMs: 5 * 60_000 })

export default defineEventHandler(async (event): Promise<TrayectoResponse> => {
  // Los puntos son dato del visitante: fuera de la caché compartida.
  setResponseHeader(event, 'cache-control', 'no-store')
  const query = getQuery(event)
  const desde = parseTrayectoPunto(query.desde)
  const hasta = parseTrayectoPunto(query.hasta)
  if (!desde || !hasta)
    throw createError({ statusCode: 400, statusMessage: 'Two points inside Uruguay are required' })
  const ip = getRequestIP(event, { xForwardedFor: true }) || 'unknown'
  try {
    if (!allowed(ip, Date.now())) throw new TrayectoError(429)
    return await trayectoService.ruta(desde, hasta)
  } catch (error) {
    const statusCode = error instanceof TrayectoError ? error.statusCode : 503
    if (statusCode === 429) setResponseHeader(event, 'retry-after', '60')
    throw createError({ statusCode, statusMessage: 'Route temporarily unavailable' })
  }
})
