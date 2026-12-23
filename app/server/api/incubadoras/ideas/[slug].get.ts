import type { IdeaPage } from '../../../../utils/ideaPage'
import { cacheIdeas, loadIdeaPage } from '../../../utils/incubatedProjects'

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/**
 * Un proyecto entero: la evaluación, lo que se encontró de él y otros de su rubro. Lo piden su página
 * y el popup de la lista. Inexistente o fuera de lista → 404; base caída → 503 (un 404 le diría a
 * Google que la borre).
 */
export default defineEventHandler(async (event): Promise<IdeaPage> => {
  const slug = getRouterParam(event, 'slug') ?? ''
  let idea: IdeaPage | null
  try {
    idea = SLUG.test(slug) ? await loadIdeaPage(slug) : null
  } catch (error) {
    console.error('[incubadoras] página de una idea:', error)
    throw createError({ statusCode: 503, statusMessage: 'No pudimos cargar el proyecto' })
  }
  if (!idea) throw createError({ statusCode: 404, statusMessage: 'No existe ese proyecto' })
  cacheIdeas(event)
  return idea
})
