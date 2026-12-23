// "¿Es tu número? Sacalo de este sitio". Borra el teléfono del aviso y guarda el hash de cada número
// para que ninguna corrida lo vuelva a publicar, en ningún aviso. No pide pruebas de titularidad a
// propósito: sacar un número de la vista es el lado seguro de equivocarse.
import { carKeyValid } from '../../../../../utils/cars'
import { CarContactModel } from '../../../../models/CarContact'
import { optOutPhones } from '../../../../utils/contactOptOut'
import {
  contactNotFound,
  contactUnavailable,
  openContactRequest,
  type ContactBucket,
} from '../../../../utils/contactRoute'
import { connectDb } from '../../../../utils/db'

const requests: ContactBucket = new Map()

export default defineEventHandler(async event => {
  const key = String(getRouterParam(event, 'key') || '')
  openContactRequest(event, { bucket: requests, limit: 5, valid: carKeyValid(key) })
  try {
    await connectDb()
    const doc = await CarContactModel.findOne({ key })
      .select({ _id: 0, phones: 1 })
      .maxTimeMS(3_000)
      .lean()
    const values = [
      ...new Set(
        (Array.isArray(doc?.phones) ? doc.phones : [])
          .map(phone => String(phone?.value ?? ''))
          .filter(Boolean)
      ),
    ]
    if (!values.length) throw contactNotFound()
    await optOutPhones(values, key)
    await CarContactModel.deleteOne({ key })
    return { removed: values.length }
  } catch (error) {
    if ((error as { statusCode?: number })?.statusCode === 404) throw error
    throw contactUnavailable(error, 'Opt-out temporarily unavailable')
  }
})
