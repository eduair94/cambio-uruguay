import { createError, defineEventHandler, getRequestIP, setResponseHeader, type H3Event } from 'h3'
import { evaluateRentalFit, RentalFitError } from '../../utils/rentalFit'
import { readBoundedJsonBody } from '../../utils/boundedJsonBody'

const MAX_BODY_BYTES = 24 * 1024
const BODY_TIMEOUT_MS = 5000
const invalid = () => new RentalFitError(400)

/** Stop retaining chunks at the byte limit, including requests without Content-Length. */
export function readRentalFitBody(event: H3Event): Promise<unknown> {
  // Every failure is the same 400 here, oversize included.
  return readBoundedJsonBody(event, {
    maxBytes: MAX_BODY_BYTES,
    timeoutMs: BODY_TIMEOUT_MS,
    fail: invalid,
  }).catch(error => {
    throw error instanceof RentalFitError ? error : invalid()
  })
}

export default defineEventHandler(async event => {
  // Set before admission, reading or validation so success and every handler failure stay private.
  setResponseHeader(event, 'cache-control', 'no-store')
  try {
    return await evaluateRentalFit(
      () => readRentalFitBody(event),
      getRequestIP(event, { xForwardedFor: true }) || 'unknown'
    )
  } catch (error) {
    const statusCode = error instanceof RentalFitError ? error.statusCode : 503
    if (statusCode === 429) setResponseHeader(event, 'retry-after', '60')
    if (statusCode === 400) setResponseHeader(event, 'connection', 'close')
    throw createError({
      statusCode,
      statusMessage:
        statusCode === 400
          ? 'Invalid household search'
          : statusCode === 429
            ? 'Household search limit reached'
            : 'Household search temporarily unavailable',
    })
  }
})
