// "¿Es tu número? Sacalo de este sitio", desde la mesa de contactos de productos: los avisos de esa
// mesa no tienen ficha propia donde pedirlo. No pide pruebas de titularidad a propósito, como en
// autos y viviendas: sacar un número de la vista es el lado seguro de equivocarse.
import { AdvertContactModel } from '../../../models/AdvertContact'
import { carContactRateOk } from '../../../utils/carContacts'
import { optOutPhones } from '../../../utils/contactOptOut'
import { connectDb } from '../../../utils/db'
import { productLeadScope } from '../../../utils/productLeadQuery'

const requests = new Map<string, { count: number; resetAt: number }>()

export default defineEventHandler(async event => {
  setResponseHeader(event, 'cache-control', 'private, no-store')
  setResponseHeader(event, 'x-robots-tag', 'noindex, nofollow')
  const id = getRouterParam(event, 'id', { decode: true }) ?? ''
  if (!/^(?:fb|ml):\w{1,40}$/.test(id))
    throw createError({ statusCode: 404, statusMessage: 'Contact not found' })
  const ip = getRequestIP(event, { xForwardedFor: true }) || 'unknown'
  if (!carContactRateOk(requests, ip, 5, 10 * 60_000)) {
    setResponseHeader(event, 'retry-after', '600')
    throw createError({ statusCode: 429, statusMessage: 'Too many requests' })
  }
  await connectDb()
  const doc = await AdvertContactModel.findOne(
    { ...productLeadScope(), advertId: id },
    { _id: 0, phones: 1 }
  )
    .maxTimeMS(3_000)
    .lean()
  if (!doc?.phones?.length)
    throw createError({ statusCode: 404, statusMessage: 'Contact not found' })
  await optOutPhones(doc.phones, `advert:${id}`)
  return { removed: doc.phones.length }
})
