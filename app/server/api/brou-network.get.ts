import network from '../../utils/brouNetworkData.json'
import { brouNetworkView } from '../../utils/brouNetwork'

/** `?dept=maldonado`: cajas, horarios y cajeros del BROU en un departamento. Sin `dept`, el país. */
export default defineEventHandler(event => {
  const dept = String(getQuery(event).dept ?? '').slice(0, 40)
  const view = brouNetworkView(network, dept)
  if (!view) throw createError({ statusCode: 404, statusMessage: 'Departamento desconocido' })
  setResponseHeader(event, 'cache-control', 'public, max-age=3600, s-maxage=3600')
  return view
})
