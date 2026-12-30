// The door of a form anybody can send without an account: headers that keep the answer private, a
// limit per visitor kept in memory (no IP is stored), a field only a bot fills and the proof of work
// of the guest alerts (utils/proofOfWork.ts).
import type { H3Event } from 'h3'
import { spendPow } from '../models/PowSpend'
import { carContactRateOk } from './carContacts'
import { visitorIp } from './ipRateLimit'
import { powKey, powSecretFrom, verifySolution } from './proofOfWork'

type Bucket = Map<string, { count: number; resetAt: number }>

/** One per route: `const door = anonymousPost()`. */
export function anonymousPost(
  limits: { perMinute: number; perDay: number } = { perMinute: 3, perDay: 10 }
) {
  const minute: Bucket = new Map()
  const day: Bucket = new Map()
  /** `null`: a bot filled the trap. Answer ok and do nothing. */
  return async (
    event: H3Event
  ): Promise<{ body: Record<string, unknown>; spend: () => Promise<void> } | null> => {
    setResponseHeaders(event, {
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex',
      'referrer-policy': 'no-referrer',
    })
    const ip = visitorIp(event)
    if (
      !carContactRateOk(minute, ip, limits.perMinute, 60_000) ||
      !carContactRateOk(day, ip, limits.perDay, 86_400_000)
    )
      throw createError({ statusCode: 429, statusMessage: 'Too many requests' })

    const body = (await readBody(event).catch(() => null)) as Record<string, unknown> | null
    if (!body || typeof body !== 'object' || Array.isArray(body))
      throw createError({ statusCode: 400, statusMessage: 'Invalid request' })
    if (body.website) return null

    const key = powKey(powSecretFrom(useRuntimeConfig()))
    if (!key) throw createError({ statusCode: 503, statusMessage: 'Bot check unavailable' })
    const pow = body.pow as { signature?: string } | undefined
    const verdict = verifySolution(key, pow)
    if (verdict !== 'ok')
      throw createError({ statusCode: 403, statusMessage: `bot-check:${verdict}` })
    return {
      body,
      /** Once the fields are right and the database is connected: a proof serves for one request. */
      spend: async () => {
        if (!(await spendPow(String(pow?.signature))))
          throw createError({ statusCode: 403, statusMessage: 'bot-check:reused' })
      },
    }
  }
}
