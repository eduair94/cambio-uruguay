// El directorio de desarmaderos y casas de autopartes que el job quincenal `currency-desarmaderos` deja
// en `desarmaderossnapshots` (base del app). Sin documento devuelve null y la página lo dice: un 500
// convertiría «el job todavía no corrió» en una página rota. Un error de la base no queda en caché.
import { DesarmaderosSnapshotModel } from '../models/DesarmaderosSnapshot'
import { connectDb } from '../utils/db'
import type { DesarmaderosPayload } from '../../utils/desarmaderos'

export default defineEventHandler(async (event): Promise<DesarmaderosPayload | null> => {
  setResponseHeader(
    event,
    'cache-control',
    'public, max-age=900, s-maxage=1800, stale-while-revalidate=86400'
  )
  try {
    await connectDb()
    return await DesarmaderosSnapshotModel.findOne({ key: 'uy' })
      .select({ _id: 0, readAt: 1, entries: 1 })
      .lean<DesarmaderosPayload>()
  } catch (error) {
    setResponseHeader(event, 'cache-control', 'no-store')
    console.warn('[desarmaderos] no se pudo leer el directorio', error)
    return null
  }
})
