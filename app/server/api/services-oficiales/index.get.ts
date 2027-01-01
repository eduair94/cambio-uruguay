// Las marcas que publican sus services oficiales en Uruguay, con cuántos talleres y en qué departamentos.
import { officialHub } from '../../../utils/officialServices'
import { OFFICIAL_REGISTRY, readOfficialChecks } from '../../utils/officialServices'

export default defineEventHandler(async event => {
  setResponseHeader(
    event,
    'cache-control',
    'public, max-age=900, s-maxage=3600, stale-while-revalidate=86400'
  )
  return officialHub(OFFICIAL_REGISTRY, await readOfficialChecks())
})
