// ¿Esta vivienda tiene un número que mostrar? Lo preguntan la vista rápida y el panel del mapa de
// alquileres, que no traen la ficha, para dibujar el botón sólo cuando hay algo detrás. Nunca
// devuelve un número; la baja se respeta igual, porque el pedido del número revalida todo.
import { propertyContactOperation } from '../../../../../utils/propertyContact'
import { carContactRateOk } from '../../../../utils/carContacts'
import { connectDb } from '../../../../utils/db'
import {
  findPropertyContact,
  loadPropertyContactListing,
  propertyContactKeyValid,
} from '../../../../utils/propertyContactStore'

const reads = new Map<string, { count: number; resetAt: number }>()

export default defineEventHandler(async event => {
  setResponseHeader(event, 'x-robots-tag', 'noindex, nofollow')
  const operation = propertyContactOperation(getRouterParam(event, 'operation'))
  const key = String(getRouterParam(event, 'key') || '')
  if (!operation || !propertyContactKeyValid(operation, key)) {
    setResponseHeader(event, 'cache-control', 'public, max-age=300, s-maxage=3600')
    return { hasContact: false }
  }
  const ip = getRequestIP(event, { xForwardedFor: true }) || 'unknown'
  if (!carContactRateOk(reads, ip, 240, 10 * 60_000)) {
    setResponseHeader(event, 'cache-control', 'private, no-store')
    setResponseHeader(event, 'retry-after', '600')
    throw createError({ statusCode: 429, statusMessage: 'Too many requests' })
  }
  try {
    await connectDb()
    const contact = await findPropertyContact(await loadPropertyContactListing(operation, key))
    setResponseHeader(event, 'cache-control', 'public, max-age=60, s-maxage=600')
    return { hasContact: !!contact }
  } catch (error) {
    setResponseHeader(event, 'cache-control', 'private, no-store')
    throw createError({
      statusCode: 503,
      statusMessage: 'Contact temporarily unavailable',
      cause: error,
    })
  }
})
