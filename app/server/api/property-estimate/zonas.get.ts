// The places the estimator can answer about, for its field. Asked by the page once.
import type { PropertyEstimateZones } from '../../../utils/propertyEstimate'
import { fetchBackend } from '../../utils/fetchAcrossRestart'

export default defineEventHandler(async (event): Promise<PropertyEstimateZones> => {
  const base = useRuntimeConfig().apiBaseServer
  const found = await fetchBackend(
    timeout =>
      $fetch<PropertyEstimateZones | null>(`${base}/property-estimate/zones`, {
        timeout,
        retry: 0,
      }),
    { timeoutsMs: [6_000, 4_000] }
  ).catch(() => null)
  setResponseHeader(
    event,
    'cache-control',
    found?.zones.length ? 'public, max-age=600, s-maxage=1800' : 'no-store'
  )
  if (!found?.zones.length)
    throw createError({ statusCode: 503, statusMessage: 'Estimator is not available' })
  return found
})
