// Una página del directorio de residenciales, buscada, filtrada y ordenada acá; `zona` la limita a una de
// las zonas con página propia. El documento entero (unas 760 fichas) lo deja el job semanal
// `currency-residenciales`. Sin él, o si la base no contesta, la lista vuelve vacía y `unavailable`, sin
// caché: un 500 convertiría «el job todavía no corrió» en una página rota.
import { ResidencialesSnapshotModel } from '../models/ResidencialesSnapshot'
import { connectDb } from '../utils/db'
import {
  type ResidencialesDocument,
  type ResidencialesResponse,
  residencialZone,
  residencialesList,
  residencialesNormalizeQuery,
} from '../../utils/residenciales'

async function readDocument(): Promise<ResidencialesDocument | null> {
  try {
    await connectDb()
    return await ResidencialesSnapshotModel.findOne({ key: 'uy' })
      .select({ _id: 0, readAt: 1, editions: 1, entries: 1 })
      .lean<ResidencialesDocument>()
  } catch (error) {
    console.warn('[residenciales] no se pudo leer el directorio', error)
    return null
  }
}

export default defineEventHandler(async (event): Promise<ResidencialesResponse> => {
  const raw = getQuery(event)
  const zone = residencialZone(raw.zona)
  if (raw.zona && !zone) throw createError({ statusCode: 404, statusMessage: 'Zona desconocida' })
  const document = await readDocument()
  setResponseHeader(
    event,
    'cache-control',
    document ? 'public, max-age=900, s-maxage=1800, stale-while-revalidate=86400' : 'no-store'
  )
  return residencialesList(document, zone, residencialesNormalizeQuery(zone, raw))
})
