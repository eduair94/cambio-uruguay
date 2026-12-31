import { createError, defineEventHandler, setResponseHeader } from 'h3'
import { normalizeRentalEstimateQuery } from '../../../utils/rentalAnalysis'
import { readBoundedJsonBody } from '../../utils/boundedJsonBody'
import { loadRentalEstimate, RentalAnalysisStaleError } from '../../utils/rentalAnalysis'

/** Ten short fields: a real request is under 400 bytes. */
const MAX_BODY_BYTES = 4 * 1024
const invalid = (statusCode: 400 | 413) =>
  createError({
    statusCode,
    statusMessage: 'Provide a valid location, dwelling type, rooms, area and currency',
  })

export default defineEventHandler(async event => {
  setResponseHeader(event, 'cache-control', 'no-store')
  const body = await readBoundedJsonBody(event, { maxBytes: MAX_BODY_BYTES, fail: invalid })
  const query =
    body && typeof body === 'object' && !Array.isArray(body)
      ? normalizeRentalEstimateQuery(body as Record<string, unknown>)
      : null
  if (!query) throw invalid(400)
  try {
    return await loadRentalEstimate(query)
  } catch (error) {
    throw createError({
      statusCode: 503,
      statusMessage: 'Rental estimate is temporarily unavailable',
      data:
        error instanceof RentalAnalysisStaleError
          ? { code: error.code, generatedAt: error.generatedAt }
          : undefined,
      cause: error,
    })
  }
})
