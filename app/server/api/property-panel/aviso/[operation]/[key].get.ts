// How long the advert of a page has been published and how long similar ones take to leave. By the key
// of its page (/alquileres/<key>, /venta-viviendas-uruguay/<key>): the rows of one page are the
// same home on several portals.
import type { PanelListing } from '../../../../../utils/propertyPanel'
import { propertySaleValidKey } from '../../../../../utils/propertySales'
import { rentalValidKey } from '../../../../../utils/rentals'
import { PanelRowModel, type StoredPanelRow } from '../../../../models/PropertyPanelData'
import { connectDb } from '../../../../utils/db'
import { listingTime } from '../../../../utils/propertyPanel'

export default defineEventHandler(async (event): Promise<PanelListing | null> => {
  const operation = getRouterParam(event, 'operation')
  const key = String(getRouterParam(event, 'key') ?? '').trim()
  const valid =
    operation === 'alquiler'
      ? rentalValidKey(key)
      : operation === 'venta' && propertySaleValidKey(key)
  if (!valid) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  await connectDb()
  const rows = await PanelRowModel.find({
    page: key,
    operation: operation === 'alquiler' ? 'rent' : 'sale',
  })
    .select({ _id: 0 })
    .limit(20)
    .maxTimeMS(3_000)
    .lean<StoredPanelRow[]>()
    .exec()
  setResponseHeader(event, 'cache-control', 'public, max-age=300, s-maxage=1800')
  return listingTime(rows, new Date().toISOString().slice(0, 10))
})
