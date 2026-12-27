// Las guías más leídas del mes, para el bloque al pie de cada guía (`pages/guias/[slug].vue`).
//
// `?exclude=<slug>` saca la guía que el lector ya está leyendo. Devuelve a lo sumo
// `GUIDE_MOST_READ` filas livianas y cuántas guías hay en total; sin orden por visitas (dato
// ausente o viejo) la lista vuelve vacía y el bloque no se dibuja: no se inventa un ranking.
//
// El índice tuvo 28 vistas en 28 días contra 2.277 de las guías (medido el 2026-12-02): la misma
// lista rinde donde están los lectores.
import { guideIndexAllRows, readGuideOrder } from '../utils/guideIndexData'
import { GUIDE_MOST_READ, mostReadGuideRows, type GuideMostRead } from '../../utils/guideIndex'

export default defineEventHandler(async (event): Promise<GuideMostRead> => {
  setResponseHeader(
    event,
    'cache-control',
    'public, max-age=1800, s-maxage=3600, stale-while-revalidate=86400'
  )

  const exclude = String(getQuery(event).exclude ?? '').slice(0, 120)
  const read = await readGuideOrder()
  const rows = guideIndexAllRows()
  return {
    rows: mostReadGuideRows(rows, read.order, exclude, GUIDE_MOST_READ),
    total: rows.length,
  }
})
