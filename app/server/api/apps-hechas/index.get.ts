// Una página de /apps-hechas-en-uruguay (`coleccion=apps`) o de /juegos-hechos-en-uruguay
// (`coleccion=juegos`): buscada, filtrada y ordenada acá, con los conteos de cada filtro y el resumen
// de la lista entera. Sin base: el último snapshot del proceso o una lista vacía marcada como
// `unavailable`, nunca un 500.
import { readPublishedApps } from '../../utils/appsHechas'
import {
  type AppsHechasResponse,
  appsHechasList,
  appsHechasNormalizeQuery,
  appsHechasScope,
} from '../../../utils/appsHechasDirectory'

export default defineEventHandler(async (event): Promise<AppsHechasResponse> => {
  const raw = getQuery(event)
  const scope = appsHechasScope(raw.coleccion)
  const { items, unavailable } = await readPublishedApps()
  setResponseHeader(
    event,
    'cache-control',
    unavailable ? 'no-store' : 'public, max-age=300, s-maxage=600, stale-while-revalidate=86400'
  )
  return appsHechasList(items, scope, appsHechasNormalizeQuery(scope, raw), unavailable)
})
