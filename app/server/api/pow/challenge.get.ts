// Un desafío de prueba de trabajo para un formulario público (ver utils/proofOfWork.ts).
// Sin estado: la firma lo hace verificable por cualquiera de las dos instancias.
import { createChallenge, powKey, powSecretFrom } from '../../utils/proofOfWork'

export default defineEventHandler(event => {
  setResponseHeader(event, 'cache-control', 'no-store, max-age=0')
  setResponseHeader(event, 'x-robots-tag', 'noindex, nofollow')
  const key = powKey(powSecretFrom(useRuntimeConfig()))
  if (!key) throw createError({ statusCode: 503, statusMessage: 'Bot check unavailable' })
  return createChallenge(key)
})
