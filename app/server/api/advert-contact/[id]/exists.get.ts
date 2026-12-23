// ¿Este aviso tiene un número que mostrar, y es celular? Lo preguntan la vista rápida y las fichas
// para dibujar el botón sólo cuando hay algo detrás. Nunca devuelve un número.
import { ADVERT_CONTACT_ID, type ContactExists } from '../../../../utils/advertContact'
import { findAdvertContact } from '../../../utils/advertContactStore'
import {
  contactUnavailable,
  openContactRequest,
  type ContactBucket,
} from '../../../utils/contactRoute'
import { connectDb } from '../../../utils/db'

const bucket: ContactBucket = new Map()

export default defineEventHandler(async (event): Promise<ContactExists> => {
  const id = getRouterParam(event, 'id', { decode: true }) ?? ''
  openContactRequest(event, { bucket, limit: 240, valid: ADVERT_CONTACT_ID.test(id) })
  let contact
  try {
    await connectDb()
    contact = await findAdvertContact(id)
  } catch (error) {
    throw contactUnavailable(error)
  }
  setResponseHeader(event, 'cache-control', 'public, max-age=60, s-maxage=600')
  return { hasContact: !!contact, whatsapp: !!contact?.phones.some(phone => phone.mobile) }
})
