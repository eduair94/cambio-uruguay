// What a home would ask, with the adverts behind the figure that are still published.
import {
  isPropertyEstimateAsked,
  propertyEstimateParams,
  propertyEstimateQueryOf,
  type PropertyEstimateFigure,
  type PropertyEstimateReply,
} from '../../../utils/propertyEstimate'
import { connectDb } from '../../utils/db'
import { fetchBackend } from '../../utils/fetchAcrossRestart'
import { estimateComparables, type StoredComparable } from '../../utils/propertyEstimateComparables'

type Stored = Omit<PropertyEstimateReply, 'estimate'> & {
  estimate:
    (Omit<PropertyEstimateFigure, 'comparables'> & { comparables: StoredComparable[] }) | null
}

export default defineEventHandler(async (event): Promise<PropertyEstimateReply> => {
  const query = propertyEstimateQueryOf(getQuery(event))
  if (!isPropertyEstimateAsked(query))
    throw createError({ statusCode: 400, statusMessage: 'Invalid property' })
  const base = useRuntimeConfig().apiBaseServer
  const found = await fetchBackend(
    timeout =>
      $fetch<Stored | null>(`${base}/property-estimate`, {
        query: propertyEstimateParams(query),
        timeout,
        retry: 0,
      }),
    { timeoutsMs: [8_000, 5_000] }
  ).catch(error => {
    console.error('[property-estimate] backend failed', String(error))
    return null
  })
  if (!found) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({ statusCode: 503, statusMessage: 'Estimator is not available' })
  }
  setResponseHeader(event, 'cache-control', 'public, max-age=300, s-maxage=600')
  const { status, generatedAt, usdUyu, zone, season, estimate } = found
  let cards: PropertyEstimateFigure['comparables'] = []
  if (estimate && query.operation !== 'season') {
    try {
      await connectDb()
      cards = await estimateComparables(query.operation, estimate.comparables)
    } catch (error) {
      // The figure does not need them.
      console.error('[property-estimate] comparables failed', error)
    }
  }
  return {
    status,
    generatedAt,
    usdUyu,
    zone,
    season,
    estimate: estimate && {
      usd: estimate.usd,
      lowUsd: estimate.lowUsd,
      highUsd: estimate.highUsd,
      n: estimate.n,
      scope: estimate.scope,
      errorPct: estimate.errorPct,
      asking: estimate.asking,
      time: estimate.time.map(({ source, at }) => ({
        source,
        at: at.map(({ gapPct, asked, halfWeeks }) => ({ gapPct, asked, halfWeeks })),
      })),
      comparables: cards,
    },
  }
})
