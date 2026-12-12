// El teléfono del vendedor de UN aviso, pedido con un clic desde la ficha. Nunca va en el HTML ni en
// el catálogo: así no lo indexa un buscador y no se baja la base entera recorriendo el directorio.
// Política: docs/app/AUTOS_CONTACTOS.md.
import { carKeyValid } from '../../../../utils/cars'
import { carContactRateOk } from '../../../utils/carContacts'
import { loadPublicCarContact } from '../../../utils/carContactLookup'

const reads = new Map<string, { count: number; resetAt: number }>()

export default defineEventHandler(async event => {
  setResponseHeader(event, 'cache-control', 'private, no-store')
  setResponseHeader(event, 'x-robots-tag', 'noindex, nofollow')
  const key = String(getRouterParam(event, 'key') || '')
  if (!carKeyValid(key)) throw createError({ statusCode: 404, statusMessage: 'Contact not found' })
  const ip = getRequestIP(event, { xForwardedFor: true }) || 'unknown'
  if (!carContactRateOk(reads, ip, 30, 10 * 60_000)) {
    setResponseHeader(event, 'retry-after', '600')
    throw createError({ statusCode: 429, statusMessage: 'Too many requests' })
  }
  let found
  try {
    found = await loadPublicCarContact(key)
  } catch (error) {
    throw createError({
      statusCode: 503,
      statusMessage: 'Contact temporarily unavailable',
      cause: error,
    })
  }
  if (!found) throw createError({ statusCode: 404, statusMessage: 'Contact not found' })
  return found.contact
})
