// Una persona miró un elemento de un directorio, o siguió a su sitio original
// (composables/useListingVisit.ts). docs/app/MAS_VISTOS.md.
//
// Contesta siempre lo mismo a quien no se cuenta (otro país, un programa, una repetida): saber el motivo
// sólo le sirve a quien quiere inflar un aviso.
import { connectDb } from '../../utils/db'
import { readBoundedJsonBody } from '../../utils/boundedJsonBody'
import {
  countVisit,
  isProgram,
  VISIT_KINDS,
  visitItem,
  visitorNetwork,
  type VisitKind,
} from '../../utils/directoryVisits'
import { createIpRateLimit } from '../../utils/ipRateLimit'
import { isMostViewedKey } from '../../../utils/mostViewed'

const withinLimit = createIpRateLimit({ max: 60, windowMs: 60_000 })
const badRequest = () => createError({ statusCode: 400, statusMessage: 'Invalid request' })

export default defineEventHandler(async event => {
  setResponseHeaders(event, { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' })
  const site = getRequestHeader(event, 'sec-fetch-site')
  if (site && site !== 'same-origin') throw badRequest()
  const body = (await readBoundedJsonBody(event, { maxBytes: 512, fail: badRequest })) as Record<
    string,
    unknown
  > | null
  const directory = body?.d
  const item = visitItem(body?.id)
  const kind = body?.k as VisitKind
  if (!isMostViewedKey(directory) || !item || !VISIT_KINDS.includes(kind)) throw badRequest()

  setResponseStatus(event, 204)
  const userAgent = getRequestHeader(event, 'user-agent') || ''
  // Sólo Uruguay, que es de quien habla el ranking: afuera, casi todo es tráfico automatizado.
  if (getRequestHeader(event, 'cf-ipcountry') !== 'UY' || isProgram(userAgent)) return null
  const network = visitorNetwork(
    getRequestHeader(event, 'x-real-ip'),
    getRequestHeader(event, 'cf-connecting-ip')
  )
  if (!network || !withinLimit(network, Date.now())) return null
  try {
    await connectDb()
    await countVisit(
      String(useRuntimeConfig().apiAdminToken || ''),
      { directory, item, kind, network, userAgent },
      new Date()
    )
  } catch (error) {
    // Una visita sin contar no es un error para quien mira. Sólo la clase: el mensaje puede traer la conexión.
    console.warn('[directorios/visita]', (error as Error)?.name)
  }
  return null
})
