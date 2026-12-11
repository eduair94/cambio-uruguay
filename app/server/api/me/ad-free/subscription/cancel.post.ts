// Cancels the signed-in account's monthly donation at the provider. By the order id (the summary
// never shows provider ids); someone else's order answers like a missing one. What was already
// paid keeps its month: the period ends when the last charge's month does.
import { requireUser } from '../../../../utils/auth'
import { adFreeSummary, sessionIsComplimentary } from '../../../../utils/adFreeStore'
import { cancelSubscription } from '../../../../utils/adFreeSubscriptions'

export default defineEventHandler(async event => {
  const user = await requireUser(event)
  setResponseHeader(event, 'cache-control', 'private, no-store')
  const body = ((await readBody(event).catch(() => null)) ?? {}) as Record<string, unknown>
  const orderId = typeof body.orderId === 'string' ? body.orderId : ''
  if (!/^[a-f0-9]{24}$/.test(orderId)) {
    throw createError({ statusCode: 400, statusMessage: 'Aporte inválido.' })
  }
  let result: 'ok' | 'not_found'
  try {
    result = await cancelSubscription(user.uid, orderId)
  } catch (error) {
    console.warn(
      '[ad-free] subscription cancel failed',
      error instanceof Error ? error.message : error
    )
    throw createError({
      statusCode: 502,
      statusMessage: 'El medio de pago no respondió. Probá de nuevo en un rato.',
    })
  }
  if (result === 'not_found') {
    throw createError({ statusCode: 404, statusMessage: 'No encontramos ese aporte mensual.' })
  }
  return adFreeSummary(user.uid, { complimentary: sessionIsComplimentary(user) })
})
