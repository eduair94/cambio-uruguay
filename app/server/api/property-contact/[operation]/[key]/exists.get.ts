// ¿Esta vivienda tiene un número que mostrar? Lo preguntan la vista rápida y el panel del mapa de
// alquileres, que no traen la ficha, para dibujar el botón sólo cuando hay algo detrás. Nunca
// devuelve un número; la baja se respeta igual, porque el pedido del número revalida todo.
import { propertyContactOperation } from '../../../../../utils/propertyContact'
import {
  contactUnavailable,
  openContactRequest,
  type ContactBucket,
} from '../../../../utils/contactRoute'
import { connectDb } from '../../../../utils/db'
import {
  findPropertyContact,
  loadPropertyContactListing,
  propertyContactKeyValid,
} from '../../../../utils/propertyContactStore'

const reads: ContactBucket = new Map()

export default defineEventHandler(async event => {
  const operation = propertyContactOperation(getRouterParam(event, 'operation'))
  const key = String(getRouterParam(event, 'key') || '')
  if (!operation || !propertyContactKeyValid(operation, key)) {
    setResponseHeader(event, 'x-robots-tag', 'noindex, nofollow')
    setResponseHeader(event, 'cache-control', 'public, max-age=300, s-maxage=3600')
    return { hasContact: false }
  }
  openContactRequest(event, { bucket: reads, limit: 240, valid: true })
  try {
    await connectDb()
    const contact = await findPropertyContact(await loadPropertyContactListing(operation, key))
    setResponseHeader(event, 'cache-control', 'public, max-age=60, s-maxage=600')
    return { hasContact: !!contact }
  } catch (error) {
    throw contactUnavailable(error)
  }
})
