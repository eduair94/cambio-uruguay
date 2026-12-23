// El teléfono del anunciante de UNA vivienda, pedido con un clic. Nunca va en el HTML ni en la lista:
// así no lo indexa un buscador y no se baja la tabla recorriendo el directorio. Mismo modelo que
// autos (/api/cars/contact/<key>); la mesa de contactos sigue siendo el producto pago. Política:
// docs/app/PROPERTY_ADVERTISERS.md, «El teléfono de un aviso».
import { propertyContactOperation } from '../../../../utils/propertyContact'
import {
  contactNotFound,
  contactUnavailable,
  openContactRequest,
  type ContactBucket,
} from '../../../utils/contactRoute'
import { connectDb } from '../../../utils/db'
import {
  findPropertyContact,
  loadPropertyContactListing,
  propertyContactKeyValid,
} from '../../../utils/propertyContactStore'

const reads: ContactBucket = new Map()

export default defineEventHandler(async event => {
  const operation = propertyContactOperation(getRouterParam(event, 'operation'))
  const key = String(getRouterParam(event, 'key') || '')
  const valid = !!operation && propertyContactKeyValid(operation, key)
  openContactRequest(event, { bucket: reads, limit: 30, valid })
  let contact
  try {
    await connectDb()
    contact = await findPropertyContact(await loadPropertyContactListing(operation!, key))
  } catch (error) {
    throw contactUnavailable(error)
  }
  if (!contact) throw contactNotFound()
  return contact
})
