// «Ver quién es» de la ficha de un auto: lo que la cuenta de WhatsApp de ESE celular muestra a
// cualquiera que lo agende (nombre, foto, «info», perfil de empresa), leído por el job
// `currency-wa-check` en `phonewachecks`. El número tiene que ser uno de los que la ficha ya publica
// de este aviso (mismas reglas que /api/cars/contact/<key>: aviso vigente, 21 días, bajas), así que
// el popup no abre nada que la ficha no muestre ya, y no sirve para consultar un número cualquiera.
// Nunca el análisis facial del checker. Ver docs/app/AUTOS_CONTACTOS.md y CONTACTOS_WHATSAPP.md.
import mongoose from 'mongoose'
import { carKeyValid } from '../../../../../utils/cars'
import { carContactMobile } from '../../../../utils/carContacts'
import { loadPublicCarContact } from '../../../../utils/carContactLookup'
import {
  contactNotFound,
  contactUnavailable,
  openContactRequest,
  type ContactBucket,
} from '../../../../utils/contactRoute'
import {
  WA_CHECK_COLLECTION,
  whatsappDetail,
  type StoredWaCheck,
} from '../../../../utils/leadWhatsapp'

const reads: ContactBucket = new Map()
const STORED_FIELDS = {
  _id: 0,
  phone: 1,
  status: 1,
  type: 1,
  checkedAt: 1,
  profile: 1,
  profileAt: 1,
}

export default defineEventHandler(async event => {
  const key = String(getRouterParam(event, 'key') || '')
  openContactRequest(event, { bucket: reads, limit: 30, valid: carKeyValid(key) })
  const lookup = async (): Promise<{
    phone: string
    title: string | null
    stored: StoredWaCheck | null
  } | null> => {
    const found = await loadPublicCarContact(key)
    const phone = carContactMobile(found?.contact ?? null, getQuery(event).phone)
    if (!found || !phone) return null
    const stored = (await mongoose.connection.db
      ?.collection(WA_CHECK_COLLECTION)
      .findOne({ phone }, { projection: STORED_FIELDS, maxTimeMS: 3_000 })) as
      StoredWaCheck | null | undefined
    return { phone, title: found.title, stored: stored ?? null }
  }
  let answer
  try {
    answer = await lookup()
  } catch (error) {
    throw contactUnavailable(error)
  }
  if (!answer) throw contactNotFound()
  // Completo: la ficha ya muestra este número a cualquiera, y el perfil sigue al permiso del número.
  return whatsappDetail(answer.phone, answer.stored, true, answer.title)
})
