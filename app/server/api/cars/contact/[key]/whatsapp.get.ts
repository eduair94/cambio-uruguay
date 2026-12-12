// «Ver quién es» de la ficha de un auto: lo que la cuenta de WhatsApp de ESE celular muestra a
// cualquiera que lo agende (nombre, foto, «info», perfil de empresa), leído por el job
// `currency-wa-check` en `phonewachecks`. El número tiene que ser uno de los que la ficha ya publica
// de este aviso (mismas reglas que /api/cars/contact/<key>: aviso vigente, 21 días, bajas), así que
// el popup no abre nada que la ficha no muestre ya, y no sirve para consultar un número cualquiera.
// Nunca el análisis facial del checker. Ver docs/app/AUTOS_CONTACTOS.md y CONTACTOS_WHATSAPP.md.
import mongoose from 'mongoose'
import { carKeyValid } from '../../../../../utils/cars'
import { carContactMobile, carContactRateOk } from '../../../../utils/carContacts'
import { loadPublicCarContact } from '../../../../utils/carContactLookup'
import {
  WA_CHECK_COLLECTION,
  whatsappDetail,
  type StoredWaCheck,
} from '../../../../utils/leadWhatsapp'

const reads = new Map<string, { count: number; resetAt: number }>()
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
  setResponseHeader(event, 'cache-control', 'private, no-store')
  setResponseHeader(event, 'x-robots-tag', 'noindex, nofollow')
  const key = String(getRouterParam(event, 'key') || '')
  if (!carKeyValid(key)) throw createError({ statusCode: 404, statusMessage: 'Contact not found' })
  const ip = getRequestIP(event, { xForwardedFor: true }) || 'unknown'
  if (!carContactRateOk(reads, ip, 30, 10 * 60_000)) {
    setResponseHeader(event, 'retry-after', '600')
    throw createError({ statusCode: 429, statusMessage: 'Too many requests' })
  }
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
    throw createError({
      statusCode: 503,
      statusMessage: 'Contact temporarily unavailable',
      cause: error,
    })
  }
  if (!answer) throw createError({ statusCode: 404, statusMessage: 'Contact not found' })
  // Completo: la ficha ya muestra este número a cualquiera, y el perfil sigue al permiso del número.
  return whatsappDetail(answer.phone, answer.stored, true, answer.title)
})
