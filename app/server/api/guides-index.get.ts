// Lo que lista el índice de guías (/guias): una fila liviana por guía (título, bajada, fecha y
// tema), los temas del filtro y el orden «más leídas».
//
// POR QUÉ UNA RUTA y no importar el catálogo en la página: `utils/guides.ts` son 1,6 MB de fuente
// con el cuerpo de cada guía, y el índice sólo muestra el título y la bajada. Hasta el 2026-12-03
// la página lo importaba entero en el navegador para dibujar 166 tarjetas.
//
// De dónde sale el orden y por qué la base no puede frenar la página: `server/utils/guideIndexData.ts`.
// Un dato ausente, mal formado o de más de tres días vuelve como "no hay orden"
// (`utils/guideIndex.ts`) y la página ordena por fecha.
//
// Cacheada una hora: el catálogo cambia con una publicación, que purga el borde, y el orden, una
// vez por día.
import { guideIndexAllRows, guideIndexThemes, readGuideOrder } from '../utils/guideIndexData'
import type { GuideIndexData } from '../../utils/guideIndex'

export default defineEventHandler(async (event): Promise<GuideIndexData> => {
  setResponseHeader(
    event,
    'cache-control',
    'public, max-age=1800, s-maxage=3600, stale-while-revalidate=86400'
  )

  const read = await readGuideOrder()
  return { rows: guideIndexAllRows(), themes: guideIndexThemes, order: read.order, asOf: read.asOf }
})
