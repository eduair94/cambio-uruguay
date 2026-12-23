// "¿Es tu número? Sacalo de este sitio", del lado de las viviendas. Guarda el hash de cada número en
// la MISMA lista de bajas que autos (`carcontactoptouts`: un número es uno solo, sea de un auto o de
// una casa) y borra ese número de todos los avisos de `propertycontacts`, así tampoco lo muestra la
// mesa de contactos. Los jobs de contactos leen la lista y no lo vuelven a guardar. No pide pruebas
// de titularidad a propósito: sacar un número de la vista es el lado seguro de equivocarse.
import { propertyContactOperation } from '../../../../../utils/propertyContact'
import { uyContactPhoneValid } from '../../../../utils/carContacts'
import { optOutPhones } from '../../../../utils/contactOptOut'
import {
  contactNotFound,
  contactUnavailable,
  openContactRequest,
  type ContactBucket,
} from '../../../../utils/contactRoute'
import { connectDb } from '../../../../utils/db'
import {
  loadPropertyContactDocs,
  loadPropertyContactListing,
  propertyContactKeyValid,
} from '../../../../utils/propertyContactStore'

const requests: ContactBucket = new Map()

export default defineEventHandler(async event => {
  const operation = propertyContactOperation(getRouterParam(event, 'operation'))
  const key = String(getRouterParam(event, 'key') || '')
  const valid = !!operation && propertyContactKeyValid(operation, key)
  openContactRequest(event, { bucket: requests, limit: 5, valid })
  try {
    await connectDb()
    const listing = await loadPropertyContactListing(operation!, key)
    const docs = listing ? await loadPropertyContactDocs(listing) : []
    const values = [
      ...new Set(docs.map(doc => String(doc.phone ?? '')).filter(uyContactPhoneValid)),
    ]
    if (!values.length) throw contactNotFound()
    await optOutPhones(values, `property:${operation}:${key}`)
    return { removed: values.length }
  } catch (error) {
    if ((error as { statusCode?: number })?.statusCode === 404) throw error
    throw contactUnavailable(error, 'Opt-out temporarily unavailable')
  }
})
