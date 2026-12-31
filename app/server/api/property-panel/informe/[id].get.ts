// The report of one home: its estimate, its zone, the weeks at each price and the adverts like it. By
// the id of the advert, open to whoever has the link: an agency sends it to the owner.
import {
  isPanelRowId,
  type PanelReport,
  type StoredEstimate,
} from '../../../../utils/propertyPanel'
import { PROPERTY_ESTIMATE_LIMITS } from '../../../../utils/propertyEstimate'
import {
  PanelRowModel,
  PanelZoneModel,
  type StoredPanelRow,
  type StoredPanelZone,
} from '../../../models/PropertyPanelData'
import { connectDb } from '../../../utils/db'
import { fetchBackend } from '../../../utils/fetchAcrossRestart'
import { estimateComparables } from '../../../utils/propertyEstimateComparables'
import { panelMeta, publicZone } from '../../../utils/propertyPanel'
import { homesOfRows } from '../../../utils/propertyPanelReply'

/** The same question the estimator of the site answers. Only its weeks and its similar adverts are
 *  used: the figure of a home is always the one of its row, which hid its own agency. Undefined when
 *  the estimator did not answer. */
async function similar(row: StoredPanelRow): Promise<StoredEstimate | null | undefined> {
  const zone = row.neighborhood || row.department
  if (row.bedrooms === null || !zone) return null
  const [least, most] = PROPERTY_ESTIMATE_LIMITS.area
  const area = row.areaM2 && row.areaM2 >= least && row.areaM2 <= most ? { area: row.areaM2 } : {}
  return fetchBackend(
    timeout =>
      $fetch<{ estimate: StoredEstimate | null } | null>(
        `${useRuntimeConfig().apiBaseServer}/property-estimate`,
        {
          query: {
            operation: row.operation,
            department: row.department,
            zone,
            type: row.propertyType,
            bedrooms: row.bedrooms,
            ...area,
          },
          timeout,
          retry: 0,
        }
      ),
    { timeoutsMs: [6_000] }
  )
    .then(found => found?.estimate ?? null)
    .catch(error => {
      console.error('[property-panel] estimate failed', String(error))
      return undefined
    })
}

export default defineEventHandler(async (event): Promise<PanelReport> => {
  const id = getRouterParam(event, 'id', { decode: true })
  if (!isPanelRowId(id)) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  await connectDb()
  const [meta, row] = await Promise.all([
    panelMeta(),
    PanelRowModel.findOne({ id }).select({ _id: 0 }).maxTimeMS(5_000).lean<StoredPanelRow>().exec(),
  ])
  if (!row || !meta) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  const [zone, found, [home]] = await Promise.all([
    PanelZoneModel.findOne({ id: `${row.zone}|${row.propertyType}` })
      .select({ _id: 0 })
      .maxTimeMS(5_000)
      .lean<StoredPanelZone>()
      .exec(),
    similar(row),
    homesOfRows([row]),
  ])
  const others = (found?.comparables ?? []).filter(({ key }) => key !== row.page)
  const comparables = await estimateComparables(row.operation, others).catch(error => {
    console.error('[property-panel] comparables failed', String(error))
    return null
  })
  // A report with a hole is not kept for the next reader.
  setResponseHeader(
    event,
    'cache-control',
    found === undefined || !comparables ? 'no-store' : 'public, max-age=300, s-maxage=600'
  )
  return {
    generatedAt: meta.generatedAt,
    usdUyu: meta.usdUyu,
    home: home!,
    weeks: found?.time.find(({ source }) => source === row.source)?.at ?? [],
    zone: zone && publicZone(zone, false),
    comparables: (comparables ?? []).map(({ usd: _, ...card }) => card),
  }
})
