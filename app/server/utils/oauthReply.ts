import type { H3Event } from 'h3'
import { createIpRateLimit, visitorIp } from './ipRateLimit'
import { OAuthError } from './oauthStore'

// Claude and ChatGPT call from a few addresses for everybody, so the limit is wide: it stops a loop.
const allow = createIpRateLimit({ max: 600, windowMs: 60_000 })
/** Registering writes a row for whoever asks. */
export const allowRegister = createIpRateLimit({ max: 60, windowMs: 60_000 })

/** Answers an application the way the standard asks: the error at the top of the body, never cached. */
export async function oauthReply<T>(event: H3Event, work: () => Promise<T>, limit = allow) {
  setResponseHeader(event, 'cache-control', 'no-store')
  setResponseHeader(event, 'access-control-allow-origin', '*')
  const fail = (status: number, error: string, description: string) => {
    setResponseStatus(event, status)
    return { error, error_description: description }
  }
  if (!limit(visitorIp(event), Date.now()))
    return fail(429, 'temporarily_unavailable', 'Too many requests')
  try {
    return await work()
  } catch (error) {
    if (error instanceof OAuthError) return fail(error.status, error.code, error.message)
    console.error('[oauth] request failed', error instanceof Error ? error.message : 'error')
    return fail(503, 'temporarily_unavailable', 'Try again in a moment')
  }
}

/** The body as fields, whether it came as a form (the standard) or as JSON. */
export async function oauthBody(event: H3Event): Promise<Record<string, unknown>> {
  const body = await readBody(event).catch(() => null)
  return body && typeof body === 'object' && !Array.isArray(body) ? { ...body } : {}
}
