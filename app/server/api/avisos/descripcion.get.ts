// Lo que escribió el vendedor de UN aviso, para la vista rápida de los directorios: la lista no lo
// trae porque 24 textos enteros pesan más que los avisos (docs/app/DESCRIPCIONES.md).
import { ADVERT_DESCRIPTION_ID, feedHasDescriptions } from '../../../utils/advertDescription'
import { readDirectoryDescription } from '../../utils/advertDescription'
import { connectDb } from '../../utils/db'

export default defineEventHandler(async (event): Promise<{ description: string | null }> => {
  const query = getQuery(event)
  const feed = String(query.rubro ?? '')
  const id = String(query.id ?? '')
  if (
    !/^[a-z0-9-]{2,30}$/.test(feed) ||
    !feedHasDescriptions(feed) ||
    !ADVERT_DESCRIPTION_ID.test(id)
  )
    throw createError({ statusCode: 400, statusMessage: 'Aviso inválido' })
  setResponseHeader(event, 'x-robots-tag', 'noindex')
  try {
    await connectDb()
    const description = await readDirectoryDescription(feed, id, String(query.aviso ?? ''))
    setResponseHeader(event, 'cache-control', 'public, max-age=600, s-maxage=3600')
    return { description }
  } catch (error) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({
      statusCode: 503,
      statusMessage: 'Descripción no disponible por ahora',
      cause: error,
    })
  }
})
