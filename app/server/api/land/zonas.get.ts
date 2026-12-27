import type { LandZone } from '../../../utils/land'
import { landCatalogFor } from '../../utils/landIndex'

/** What bare lots ask per square metre in each place with enough of them, the largest places first. */
export default defineEventHandler(
  async (event): Promise<{ zones: LandZone[]; without: number; generatedAt: string | null }> => {
    const catalog = await landCatalogFor(event)
    setResponseHeader(
      event,
      'cache-control',
      catalog ? 'public, max-age=600, s-maxage=1800' : 'no-store'
    )
    const all = [...(catalog?.zones.values() ?? [])]
    const zones = all.filter(zone => zone.lots !== null)
    return {
      zones,
      /** Places with adverts and too few lots for a figure. */
      without: all.length - zones.length,
      generatedAt: catalog?.coverage.generatedAt ?? null,
    }
  }
)
