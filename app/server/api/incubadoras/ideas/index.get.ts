import { IDEAS_EMPTY, ideasResponse, type IdeasResponse } from '../../../../utils/ideaEvaluation'
import { cacheIdeas, loadIdeas } from '../../../utils/incubatedProjects'

/**
 * La lista de /ideas-de-negocio-para-retomar-uruguay: lo que muestra cada tarjeta y, enteras, las
 * mejores para probar ahora. El resto de cada evaluación se pide al abrirla (`ideas/<clave>`).
 *
 * Si la base falla devuelve la forma vacía con `unavailable` y sin caché: la página lo dice, y el
 * borde no sigue sirviendo un vacío cuando la base vuelve.
 */
export default defineEventHandler(async (event): Promise<IdeasResponse> => {
  try {
    const { meta, projects } = await loadIdeas()
    const response = ideasResponse(meta, projects)
    if (!response.ideas.length) throw new Error('sin ideas publicadas todavía')
    cacheIdeas(event)
    return response
  } catch (error) {
    console.error('[incubadoras] lista de ideas:', error)
    setResponseHeader(event, 'cache-control', 'no-store')
    return { ...IDEAS_EMPTY, unavailable: true }
  }
})
