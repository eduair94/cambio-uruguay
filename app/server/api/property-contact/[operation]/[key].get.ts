// El teléfono del anunciante de UNA vivienda, pedido con un clic. Nunca va en el HTML ni en la lista:
// así no lo indexa un buscador y no se baja la tabla recorriendo el directorio. Mismo modelo que
// autos (/api/cars/contact/<key>); la mesa de contactos sigue siendo el producto pago. Política:
// docs/app/PROPERTY_ADVERTISERS.md, «El teléfono de un aviso».
import { propertyContactOperation } from '../../../../utils/propertyContact'
import { carContactRateOk } from '../../../utils/carContacts'
import { connectDb } from '../../../utils/db'
import {
  findPropertyContact,
  loadPropertyContactListing,
  propertyContactKeyValid,
} from '../../../utils/propertyContactStore'

const reads = new Map<string, { count: number; resetAt: number }>()

export default defineEventHandler(async event => {
  setResponseHeader(event, 'cache-control', 'private, no-store')
  setResponseHeader(event, 'x-robots-tag', 'noindex, nofollow')
  const operation = propertyContactOperation(getRouterParam(event, 'operation'))
  const key = String(getRouterParam(event, 'key') || '')
  if (!operation || !propertyContactKeyValid(operation, key))
    throw createError({ statusCode: 404, statusMessage: 'Contact not found' })
  const ip = getRequestIP(event, { xForwardedFor: true }) || 'unknown'
  if (!carContactRateOk(reads, ip, 30, 10 * 60_000)) {
    setResponseHeader(event, 'retry-after', '600')
    throw createError({ statusCode: 429, statusMessage: 'Too many requests' })
  }
  let contact
  try {
    await connectDb()
    contact = await findPropertyContact(await loadPropertyContactListing(operation, key))
  } catch (error) {
    throw createError({
      statusCode: 503,
      statusMessage: 'Contact temporarily unavailable',
      cause: error,
    })
  }
  if (!contact) throw createError({ statusCode: 404, statusMessage: 'Contact not found' })
  return contact
})
