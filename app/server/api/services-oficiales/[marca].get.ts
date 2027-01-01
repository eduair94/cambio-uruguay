// Los talleres que una marca publica como suyos, con la ficha del directorio de talleres si ya está.
import { negocioRubro } from '../../../utils/negociosRubros'
import { WORKSHOPS_RUBRO, officialBrandView } from '../../../utils/officialServices'
import { readNegocios } from '../../utils/negocios'
import { OFFICIAL_REGISTRY, readOfficialChecks } from '../../utils/officialServices'

export default defineEventHandler(async event => {
  const slug = getRouterParam(event, 'marca') ?? ''
  const [checks, workshops] = await Promise.all([
    readOfficialChecks(),
    readNegocios(negocioRubro(WORKSHOPS_RUBRO)!),
  ])
  const view = officialBrandView(OFFICIAL_REGISTRY, checks, slug, workshops?.entries ?? [])
  if (!view)
    throw createError({ statusCode: 404, statusMessage: 'Esa marca no publica services oficiales' })
  setResponseHeader(
    event,
    'cache-control',
    'public, max-age=900, s-maxage=1800, stale-while-revalidate=86400'
  )
  return view
})
