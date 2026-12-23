import { ideaDetail, type IdeaDetail } from '../../../../utils/ideaEvaluation'
import { cacheIdeas, loadIdea } from '../../../utils/incubatedProjects'

const KEY = /^[a-z-]+:[a-z0-9-]{1,120}$/i

/** Una evaluación entera, para el popup de la página de ideas. */
export default defineEventHandler(async (event): Promise<IdeaDetail> => {
  const key = decodeURIComponent(getRouterParam(event, 'key') ?? '')
  const doc = KEY.test(key) ? await loadIdea(key) : null
  const detail = doc && ideaDetail(doc)
  if (!detail) throw createError({ statusCode: 404, statusMessage: 'Idea no encontrada' })
  cacheIdeas(event)
  return detail
})
