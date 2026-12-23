// El teléfono que el vendedor escribió en UN aviso de Marketplace o de motos, pedido con un clic. El
// mismo modelo que autos y viviendas; la mesa de contactos sigue siendo el producto pago. Política:
// docs/app/PRODUCT_LEADS.md, «El botón de cada aviso».
import { ADVERT_CONTACT_ID } from '../../../utils/advertContact'
import { findAdvertContact } from '../../utils/advertContactStore'
import {
  contactNotFound,
  contactUnavailable,
  openContactRequest,
  type ContactBucket,
} from '../../utils/contactRoute'
import { connectDb } from '../../utils/db'

const bucket: ContactBucket = new Map()

export default defineEventHandler(async event => {
  const id = getRouterParam(event, 'id', { decode: true }) ?? ''
  openContactRequest(event, { bucket, limit: 30, valid: ADVERT_CONTACT_ID.test(id) })
  let contact
  try {
    await connectDb()
    contact = await findAdvertContact(id)
  } catch (error) {
    throw contactUnavailable(error)
  }
  if (!contact) throw contactNotFound()
  return contact
})
