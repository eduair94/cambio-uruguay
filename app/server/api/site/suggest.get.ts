// Las páginas del sitio que salen de la base (un modelo de auto, una tienda, un dentista) y que
// responden a lo que se escribe en el buscador. Las demás las busca el navegador en su propio índice
// (`utils/siteSearch.ts` une las dos partes). La consulta no se registra.
import { searchPlaces } from '../../utils/searchPlaces'
import {
  SUGGEST_LIMIT_MAX,
  SUGGEST_Q_MAX,
  SUGGEST_Q_MIN,
  placeRow,
  type PlaceRow,
} from '../../../utils/siteSearch'

export default defineEventHandler(async (event): Promise<{ rows: PlaceRow[] }> => {
  const query = getQuery(event)
  const q = typeof query.q === 'string' ? query.q.normalize('NFC').replace(/\s+/g, ' ').trim() : ''
  const size = Array.from(q).length
  if (size < SUGGEST_Q_MIN || size > SUGGEST_Q_MAX)
    throw createError({
      statusCode: 400,
      statusMessage: `q: entre ${SUGGEST_Q_MIN} y ${SUGGEST_Q_MAX} caracteres`,
    })
  const limit = Math.min(
    SUGGEST_LIMIT_MAX,
    Math.max(1, Number.parseInt(String(query.limit), 10) || 8)
  )
  const rows = (await searchPlaces(q, limit)).map(placeRow)
  setResponseHeader(
    event,
    'cache-control',
    rows.length ? 'public, max-age=300, s-maxage=3600' : 'public, max-age=60'
  )
  return { rows }
})
