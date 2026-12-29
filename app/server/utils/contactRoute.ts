// Lo común a las rutas del teléfono de UN aviso (autos, viviendas, productos): nunca queda en una
// caché ni en un buscador, y tiene un tope por IP para que nadie se baje la tabla de a uno.
import type { H3Event } from 'h3'
import { carContactRateOk } from './carContacts'
import { visitorIp } from './ipRateLimit'

export type ContactBucket = Map<string, { count: number; resetAt: number }>

const WINDOW_MS = 10 * 60_000

export const contactNotFound = () =>
  createError({ statusCode: 404, statusMessage: 'Contact not found' })

export const contactUnavailable = (
  cause: unknown,
  statusMessage = 'Contact temporarily unavailable'
) => createError({ statusCode: 503, statusMessage, cause })

/**
 * Pone las cabeceras y corta el pedido que no corresponde: 404 si la clave es imposible (sin contarlo)
 * y 429 pasado el tope, que se cuenta cada 10 minutos por IP.
 */
export function openContactRequest(
  event: H3Event,
  options: { bucket: ContactBucket; limit: number; valid: boolean }
): void {
  setResponseHeader(event, 'cache-control', 'private, no-store')
  setResponseHeader(event, 'x-robots-tag', 'noindex, nofollow')
  if (!options.valid) throw contactNotFound()
  const ip = visitorIp(event)
  if (carContactRateOk(options.bucket, ip, options.limit, WINDOW_MS)) return
  setResponseHeader(event, 'retry-after', String(WINDOW_MS / 1_000))
  throw createError({ statusCode: 429, statusMessage: 'Too many requests' })
}
