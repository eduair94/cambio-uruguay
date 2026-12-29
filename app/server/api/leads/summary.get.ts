// Conteos públicos de las mesas de contactos, para los enlaces de los directorios. Sin teléfonos:
// se cachea en el proceso y en Cloudflare. Ver server/utils/leadSummary.ts.
import { carContactRateOk } from '../../utils/carContacts'
import { connectDb } from '../../utils/db'
import { carLeadPipeline, carLeadQueryFrom } from '../../utils/carLeadQuery'
import { productLeadPipeline, productLeadQueryFrom } from '../../utils/productLeadQuery'
import { leadPipeline, leadQueryFrom } from '../../utils/propertyLeadQuery'
import {
  cachedSummary,
  readSummary,
  summaryFilters,
  summaryPipeline,
} from '../../utils/leadSummary'
import { AdvertContactModel } from '../../models/AdvertContact'
import { CarContactModel } from '../../models/CarContact'
import { PropertyContactModel } from '../../models/PropertyContact'
import { isLeadVertical } from '../../../utils/leadAlerts'
import { visitorIp } from '../../utils/ipRateLimit'

const bucket = new Map<string, { count: number; resetAt: number }>()

export default defineEventHandler(async event => {
  const ip = visitorIp(event)
  if (!carContactRateOk(bucket, ip, 60, 60_000)) {
    throw createError({ statusCode: 429, statusMessage: 'Demasiadas consultas.' })
  }
  const raw = getQuery(event)
  const vertical = isLeadVertical(raw.vertical) ? raw.vertical : 'viviendas'
  const filters = summaryFilters(vertical, raw)
  const key = `${vertical}:${JSON.stringify(filters)}`

  const summary = await cachedSummary(key, async () => {
    await connectDb()
    if (vertical === 'autos') {
      const [result] = await CarContactModel.aggregate(
        summaryPipeline(carLeadPipeline(carLeadQueryFrom(filters), null, null))
      ).exec()
      return readSummary(vertical, result)
    }
    if (vertical === 'productos') {
      const [result] = await AdvertContactModel.aggregate(
        summaryPipeline(productLeadPipeline(productLeadQueryFrom(filters), null, null)) as any[]
      ).exec()
      return readSummary(vertical, result)
    }
    const [result] = await PropertyContactModel.aggregate(
      summaryPipeline(leadPipeline(leadQueryFrom(filters), null, null))
    ).exec()
    return readSummary(vertical, result)
  })

  setResponseHeader(
    event,
    'cache-control',
    'public, max-age=600, s-maxage=1800, stale-while-revalidate=3600'
  )
  return summary
})
