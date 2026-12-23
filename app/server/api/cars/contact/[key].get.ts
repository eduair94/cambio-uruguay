// El teléfono del vendedor de UN aviso, pedido con un clic desde la ficha. Nunca va en el HTML ni en
// el catálogo: así no lo indexa un buscador y no se baja la base entera recorriendo el directorio.
// Política: docs/app/AUTOS_CONTACTOS.md.
import { carKeyValid } from '../../../../utils/cars'
import { loadPublicCarContact } from '../../../utils/carContactLookup'
import {
  contactNotFound,
  contactUnavailable,
  openContactRequest,
  type ContactBucket,
} from '../../../utils/contactRoute'

const reads: ContactBucket = new Map()

export default defineEventHandler(async event => {
  const key = String(getRouterParam(event, 'key') || '')
  openContactRequest(event, { bucket: reads, limit: 30, valid: carKeyValid(key) })
  let found
  try {
    found = await loadPublicCarContact(key)
  } catch (error) {
    throw contactUnavailable(error)
  }
  if (!found) throw contactNotFound()
  return found.contact
})
