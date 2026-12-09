// "¿Es tu número? Sacalo de este sitio", del lado de las viviendas. Guarda el hash de cada número en
// la MISMA lista de bajas que autos (`carcontactoptouts`: un número es uno solo, sea de un auto o de
// una casa) y borra ese número de todos los avisos de `propertycontacts`, así tampoco lo muestra la
// mesa de contactos. Los jobs de contactos leen la lista y no lo vuelven a guardar. No pide pruebas
// de titularidad a propósito: sacar un número de la vista es el lado seguro de equivocarse.
import { propertyContactOperation } from '../../../../../utils/propertyContact'
import { CarContactOptOutModel } from '../../../../models/CarContactOptOut'
import { PropertyContactModel } from '../../../../models/PropertyContact'
import {
  carContactHash,
  carContactRateOk,
  uyContactPhoneValid,
} from '../../../../utils/carContacts'
import { connectDb } from '../../../../utils/db'
import {
  loadPropertyContactDocs,
  loadPropertyContactListing,
  propertyContactKeyValid,
} from '../../../../utils/propertyContactStore'

const requests = new Map<string, { count: number; resetAt: number }>()

export default defineEventHandler(async event => {
  setResponseHeader(event, 'cache-control', 'private, no-store')
  setResponseHeader(event, 'x-robots-tag', 'noindex, nofollow')
  const operation = propertyContactOperation(getRouterParam(event, 'operation'))
  const key = String(getRouterParam(event, 'key') || '')
  if (!operation || !propertyContactKeyValid(operation, key))
    throw createError({ statusCode: 404, statusMessage: 'Contact not found' })
  const ip = getRequestIP(event, { xForwardedFor: true }) || 'unknown'
  if (!carContactRateOk(requests, ip, 5, 10 * 60_000)) {
    setResponseHeader(event, 'retry-after', '600')
    throw createError({ statusCode: 429, statusMessage: 'Too many requests' })
  }
  try {
    await connectDb()
    const listing = await loadPropertyContactListing(operation, key)
    const docs = listing ? await loadPropertyContactDocs(listing) : []
    const values = [
      ...new Set(docs.map(doc => String(doc.phone ?? '')).filter(uyContactPhoneValid)),
    ]
    if (!values.length) throw createError({ statusCode: 404, statusMessage: 'Contact not found' })
    const createdAt = new Date().toISOString()
    await CarContactOptOutModel.bulkWrite(
      values.map(value => ({
        updateOne: {
          filter: { _id: carContactHash(value) },
          update: { $setOnInsert: { createdAt, key: `property:${operation}:${key}` } },
          upsert: true,
        },
      })),
      { ordered: false }
    )
    await PropertyContactModel.deleteMany({ phone: { $in: values } })
    return { removed: values.length }
  } catch (error) {
    if ((error as { statusCode?: number })?.statusCode === 404) throw error
    throw createError({
      statusCode: 503,
      statusMessage: 'Opt-out temporarily unavailable',
      cause: error,
    })
  }
})
