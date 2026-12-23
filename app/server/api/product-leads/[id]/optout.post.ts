// "¿Es tu número? Sacalo de este sitio", para un aviso de `advertcontacts`: lo piden el botón de cada
// aviso (/api/advert-contact/<id>) y el popup de la mesa de contactos de productos. No pide pruebas de titularidad a propósito,
// como en autos y viviendas: sacar un número de la vista es el lado seguro de equivocarse.
import { ADVERT_CONTACT_ID } from '../../../../utils/advertContact'
import { loadAdvertContactRows } from '../../../utils/advertContactStore'
import { optOutPhones } from '../../../utils/contactOptOut'
import {
  contactNotFound,
  contactUnavailable,
  openContactRequest,
  type ContactBucket,
} from '../../../utils/contactRoute'
import { connectDb } from '../../../utils/db'

const bucket: ContactBucket = new Map()

export default defineEventHandler(async event => {
  const id = getRouterParam(event, 'id', { decode: true }) ?? ''
  openContactRequest(event, { bucket, limit: 5, valid: ADVERT_CONTACT_ID.test(id) })
  let row
  try {
    await connectDb()
    ;[row] = await loadAdvertContactRows([id])
    if (row) await optOutPhones(row.phones, `advert:${id}`)
  } catch (error) {
    throw contactUnavailable(error, 'Opt-out temporarily unavailable')
  }
  if (!row?.phones.length) throw contactNotFound()
  return { removed: row.phones.length }
})
