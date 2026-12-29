// El popup de WhatsApp de UNA fila de las mesas de contactos (components/LeadWhatsappDialog.vue):
// el veredicto del checker y, a quien ve el número completo, el perfil de la cuenta y el enlace
// wa.me. La fila se identifica por su aviso (`listingId` de viviendas, `key` de autos,
// `id` de productos) y el teléfono se resuelve acá, como en la tabla: así un número censurado nunca viaja entero.
// Ver docs/app/CONTACTOS_WHATSAPP.md.
import mongoose from 'mongoose'
import { connectDb } from '../utils/db'
import { carContactRateOk } from '../utils/carContacts'
import { carLeadOriginFilter } from '../utils/carLeadQuery'
import { facebookAdvertId, facebookLeadPhone } from '../utils/facebookLeads'
import { productLeadScope } from '../utils/productLeadQuery'
import { leadAccess } from '../utils/propertyLeadAccess'
import { WA_CHECK_COLLECTION, whatsappDetail, type StoredWaCheck } from '../utils/leadWhatsapp'
import { AdvertContactModel } from '../models/AdvertContact'
import { CarContactModel } from '../models/CarContact'
import { PropertyContactModel } from '../models/PropertyContact'
import { isLeadVertical } from '../../utils/leadAlerts'
import type { LeadVertical } from '../../utils/propertyLeads'
import { visitorIp } from '../utils/ipRateLimit'

const bucket = new Map<string, { count: number; resetAt: number }>()
const ID = /^[\w:.-]{1,120}$/
const STORED_FIELDS = {
  _id: 0,
  phone: 1,
  status: 1,
  type: 1,
  checkedAt: 1,
  profile: 1,
  profileAt: 1,
}

async function phoneOf(vertical: LeadVertical, id: string): Promise<string | null> {
  if (vertical === 'viviendas') {
    const facebook = facebookAdvertId('alquileres', id)
    if (facebook) return facebookLeadPhone('alquileres', facebook)
    const row = await PropertyContactModel.findOne({ listingId: id }, { _id: 0, phone: 1 }).lean()
    return typeof row?.phone === 'string' && row.phone ? row.phone : null
  }
  if (vertical === 'productos') {
    const row = await AdvertContactModel.findOne(
      { ...productLeadScope(), advertId: id },
      { _id: 0, phone: 1 }
    ).lean()
    return row?.phone || null
  }
  const facebook = facebookAdvertId('autos', id)
  if (facebook) return facebookLeadPhone('autos', facebook)
  // La mesa de autos muestra el primer teléfono del aviso (carLeadQuery.ts, `$first`).
  const row = await CarContactModel.findOne(
    { key: id, origin: carLeadOriginFilter() },
    { _id: 0, phones: 1 }
  ).lean()
  const first = Array.isArray(row?.phones) ? row.phones[0]?.value : null
  return typeof first === 'string' && first ? first : null
}

export default defineEventHandler(async event => {
  const ip = visitorIp(event)
  if (!carContactRateOk(bucket, ip, 60, 60_000)) {
    throw createError({
      statusCode: 429,
      statusMessage: 'Demasiadas consultas; probá en un minuto.',
    })
  }
  const query = getQuery(event)
  const vertical = query.vertical
  const id = String(query.id ?? '')
  if (!isLeadVertical(vertical) || !ID.test(id)) {
    throw createError({ statusCode: 400, statusMessage: 'Fila inválida' })
  }
  const title = typeof query.title === 'string' ? query.title.slice(0, 160) : null

  setResponseHeader(event, 'cache-control', 'private, no-store')
  setResponseHeader(event, 'x-robots-tag', 'noindex')
  const access = await leadAccess(event)
  await connectDb()
  const phone = await phoneOf(vertical, id)
  if (!phone)
    throw createError({ statusCode: 404, statusMessage: 'Ese contacto ya no está en la mesa' })

  const collection = mongoose.connection.db?.collection(WA_CHECK_COLLECTION)
  const stored = (await collection?.findOne({ phone }, { projection: STORED_FIELDS })) as
    StoredWaCheck | null | undefined
  return whatsappDetail(phone, stored ?? null, access.full, title)
})
