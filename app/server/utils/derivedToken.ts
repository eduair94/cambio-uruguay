// A token DERIVED from the app's admin token for one narrow job (the TikTok collector's posts,
// the replies to the suggestion box): HMAC-SHA256 of NUXT_API_ADMIN_TOKEN with a fixed label.
//
// No new variable on the server, rotating the admin token rotates every derived one, and a box
// that holds a derived token can only do that one job, never call an admin route.
import { createHmac, timingSafeEqual } from 'node:crypto'

export function derivedToken(adminToken: string, label: string): string | null {
  return adminToken ? createHmac('sha256', adminToken).update(label).digest('hex') : null
}

export function derivedTokenMatches(adminToken: string, label: string, sent: unknown): boolean {
  const expected = derivedToken(adminToken, label)
  if (!expected || typeof sent !== 'string' || sent.length !== expected.length) return false
  return timingSafeEqual(Buffer.from(sent), Buffer.from(expected))
}
