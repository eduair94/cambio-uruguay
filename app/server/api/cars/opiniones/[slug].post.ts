// POST /api/cars/opiniones/<marketSlug> — «Calificalo»: de 1 a 5 estrellas y temas de una lista cerrada,
// nunca texto libre (components/cars/OwnerReviews.vue).
//
// Anónimo, con las guardas de los otros formularios del sitio: trampa, límite por IP en memoria y prueba
// de trabajo. Una conexión, un voto por modelo (volver a votar lo cambia), y el job cuenta como mucho
// cinco votos por modelo y por día (classes/carreviews/score.ts). La conexión es la IP sola: sumarle el
// navegador dejaría votar una vez por cada navegador inventado.
import { createHmac } from 'node:crypto'
import { CarCatalogModel, CarNewCatalogModel } from '../../../models/CarCatalog'
import { CarReviewVoteModel } from '../../../models/CarReviewVote'
import { spendPow } from '../../../models/PowSpend'
import { carContactRateOk } from '../../../utils/carContacts'
import { clientNetwork } from '../../../utils/clientNetwork'
import { connectDb } from '../../../utils/db'
import { powKey, powSecretFrom, verifySolution } from '../../../utils/proofOfWork'
import { carReviewVoteOf } from '../../../../utils/carReviews'
import { carMarketSlugValid } from '../../../../utils/cars'

const perMinute = new Map<string, { count: number; resetAt: number }>()
const perDay = new Map<string, { count: number; resetAt: number }>()

export default defineEventHandler(async event => {
  setResponseHeaders(event, { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' })
  const slug = String(getRouterParam(event, 'slug') || '')
  if (!carMarketSlugValid(slug)) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  const network = clientNetwork(
    String(getRequestHeader(event, 'cf-connecting-ip') || '').trim() ||
      getRequestIP(event, { xForwardedFor: true }) ||
      'unknown'
  )
  if (
    !carContactRateOk(perMinute, network, 3, 60_000) ||
    !carContactRateOk(perDay, network, 10, 86_400_000)
  )
    throw createError({ statusCode: 429, statusMessage: 'Too many requests' })

  const body = (await readBody(event).catch(() => null)) as Record<string, unknown> | null
  // Trampa: una persona no ve el campo.
  if (body?.website) return { ok: true }
  const vote = carReviewVoteOf(body)
  if (!vote) throw createError({ statusCode: 400, statusMessage: 'invalid:rating' })

  const secret = powSecretFrom(useRuntimeConfig())
  const key = powKey(secret)
  if (!key) throw createError({ statusCode: 503, statusMessage: 'Bot check unavailable' })
  const pow = body?.pow as { signature?: string } | undefined
  const verdict = verifySolution(key, pow)
  if (verdict !== 'ok')
    throw createError({ statusCode: 403, statusMessage: `bot-check:${verdict}` })

  await connectDb()
  // Sólo modelos que el directorio tiene hoy.
  const known =
    (await CarCatalogModel.exists({ marketSlug: slug })) ||
    (await CarNewCatalogModel.exists({ marketSlug: slug }))
  if (!known) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  if (!(await spendPow(String(pow?.signature))))
    throw createError({ statusCode: 403, statusMessage: 'bot-check:reused' })

  const person = createHmac('sha256', key).update(`car-review:${network}`).digest('hex')
  await CarReviewVoteModel.updateOne(
    { marketSlug: slug, person },
    { $set: { ...vote, at: new Date().toISOString() } },
    { upsert: true }
  )
  return { ok: true }
})
