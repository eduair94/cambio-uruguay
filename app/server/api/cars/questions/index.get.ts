// GET /api/cars/questions: las preguntas publicadas en /autos-usados-uruguay/preguntas.
import type { CarQuestionsIndexResponse } from '../../../../utils/carQuestions'
import { loadCarQuestionIndex, publicQuestionLink } from '../../../utils/carQuestions'

export default defineEventHandler(async (event): Promise<CarQuestionsIndexResponse> => {
  try {
    const { entries } = await loadCarQuestionIndex()
    setResponseHeader(event, 'cache-control', 'public, max-age=300, s-maxage=900')
    return {
      analyzedAt: entries[0]?.analyzedAt ?? null,
      searches: entries.filter(entry => entry.kind === 'search').map(publicQuestionLink),
      compares: entries.filter(entry => entry.kind === 'compare').map(publicQuestionLink),
    }
  } catch (error) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({
      statusCode: 503,
      statusMessage: 'The used-car questions are temporarily unavailable',
      cause: error,
    })
  }
})
