import { defineCachedEventHandler } from '#imports'
import { buildLocations, type MapBranch } from '../utils/locations'
import { insideUruguay } from '../../utils/branches'
import extra from '../data/extra-locations.json'

// Cached 10 min at the edge of the Nitro server; the backend itself also caches 10 min.
export default defineCachedEventHandler(
  async () => {
    const config = useRuntimeConfig()
    const base = config.apiBaseServer || config.public.apiBase
    let backend: any[]
    try {
      backend = await $fetch<any[]>('/locations', { baseURL: base })
    } catch (err) {
      console.error('[/api/locations] backend fetch failed:', err)
      backend = []
    }
    // A point abroad is a typo in the source (a lost minus sign, a bad geocode): better no pin than a
    // branch drawn in another country. Its /sucursal page stays, with the coordinate untrusted.
    return buildLocations(backend, extra as MapBranch[]).filter(b => insideUruguay(b.lat, b.lng))
  },
  { maxAge: 600, name: 'locations', getKey: () => 'all' }
)
