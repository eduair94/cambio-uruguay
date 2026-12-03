// La prueba de trabajo de un formulario público, del lado del servidor (utils/proofOfWork.ts explica el
// porqué). La comparten la alerta sin cuenta (server/api/alerts/subscribe.post.ts) y «¿Cuánto pagás de
// seguro?» (server/api/cars/seguro.post.ts): firma, vencimiento, edad mínima y un solo uso.
import { spendPow } from '../models/PowSpend'
import { connectDb } from './db'
import { powKey, powSecretFrom, verifySolution } from './proofOfWork'

/**
 * Tira el error que contesta el endpoint si la prueba no sirve: 503 sin secreto configurado, 403 con
 * `bot-check:<motivo>` si es inválida o ya se usó (el formulario pide otra y reintenta una vez).
 * Gastarla conecta con Mongo: va después de las guardas baratas.
 */
export async function requireProofOfWork(pow: unknown, now = Date.now()): Promise<void> {
  const key = powKey(powSecretFrom(useRuntimeConfig()))
  if (!key) throw createError({ statusCode: 503, statusMessage: 'Bot check unavailable' })
  const verdict = verifySolution(key, pow, now)
  if (verdict !== 'ok')
    throw createError({ statusCode: 403, statusMessage: `bot-check:${verdict}` })
  await connectDb()
  if (!(await spendPow(String((pow as { signature?: unknown }).signature))))
    throw createError({ statusCode: 403, statusMessage: 'bot-check:reused' })
}
