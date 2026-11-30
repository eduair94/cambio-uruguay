import { timingSafeEqual } from 'node:crypto'
import { createError, getHeader, type H3Event } from 'h3'

/**
 * Gate for the manual/cron trigger routes that share a secret with whoever calls them
 * (`/api/drivers/ingest`, `/api/analysis/backfill`, `/api/reddit-*`/refresh, `/api/blog/generate`…).
 *
 * FAILS CLOSED. With the expected token empty the answer is 503, never "let everyone through":
 * these routes spend AI tokens, hit third-party APIs or WRITE documents the site renders, and the
 * failure mode of an open default is that a forgotten env var — or a `process.env` read, which is
 * empty under pm2 in this app (see requireAdmin.ts) — publishes the endpoint to the internet.
 *
 * The token travels ONLY in a header: `authorization: Bearer <token>` or the route's own header
 * (`x-ingest-token`, `x-reddit-token`, `x-blog-token`). Never `?token=`: a query string ends up in
 * access logs, the CDN's logs and the browser history. Compared in constant time.
 */
export function requireSharedToken(event: H3Event, expected: unknown, header: string): void {
  const wanted = typeof expected === 'string' ? expected : ''
  if (!wanted) {
    throw createError({ statusCode: 503, statusMessage: 'Endpoint not configured' })
  }
  const given = Buffer.from(providedToken(event, header))
  const want = Buffer.from(wanted)
  if (given.length !== want.length || !timingSafeEqual(given, want)) {
    throw createError({ statusCode: 401, statusMessage: 'No autorizado' })
  }
}

function providedToken(event: H3Event, header: string): string {
  const own = getHeader(event, header)
  if (own) return own.trim()
  const auth = (getHeader(event, 'authorization') || '').trim()
  return auth.slice(0, 7).toLowerCase() === 'bearer ' ? auth.slice(7).trim() : ''
}
