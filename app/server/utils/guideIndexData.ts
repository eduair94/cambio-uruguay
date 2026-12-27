// Lo que comparten las dos rutas que listan guías: `/api/guides-index` (el índice /guias) y
// `/api/guides-most-read` (el bloque al pie de cada guía).
//
// Las filas se arman una vez por catálogo publicado (`liveContent.ts`) y el orden «más leídas» se lee
// del documento PÚBLICO `sitetoppages`, proyectando sólo campos de orden: ninguna cifra por página
// sale de acá.
//
// La lectura de la base (caché, tope de tiempo, reintento) es la de `topPagesOrder.ts`, que
// comparte con /api/site-pages. Sin orden el índice ordena por fecha y el bloque del pie no se
// dibuja.
import { readTopPagesOrder } from './topPagesOrder'
import { fromContent } from './liveContent'
import { guideHubs, hubsWithThemes } from '../../utils/guideHubs'
import {
  NO_READ_ORDER,
  guideIndexRows,
  guideReadOrder,
  guideThemes,
  type GuideReadOrder,
} from '../../utils/guideIndex'

export const guideIndexAllRows = fromContent(({ guides, themes }) =>
  guideIndexRows(guides, hubsWithThemes(themes))
)
export const guideIndexThemes = guideThemes(guideHubs)
const known = fromContent(({ guides }) => new Set(guides.map(guide => guide.slug)))

/** El orden «más leídas», ya limitado a guías del catálogo. Nunca falla: sin dato, lista vacía. */
export async function readGuideOrder(): Promise<GuideReadOrder> {
  const read = guideReadOrder(await readTopPagesOrder(), Date.now())
  // Una URL rota con visitas (`/guias/zzz`) entra en el orden del job y no es una guía.
  const order = read.order.filter(slug => known().has(slug))
  return order.length ? { asOf: read.asOf, order } : NO_READ_ORDER
}
