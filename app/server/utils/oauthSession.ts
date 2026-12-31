// A request that carries the token of an application the reader connected (docs/api/OAUTH.md) instead of
// a session of the site. Fails closed: a route that is not in OAUTH_ROUTES answers 403.
import { createError, type H3Event } from 'h3'
import type { UserRecord } from 'firebase-admin/auth'
import { OAUTH_ACCESS_PREFIX, oauthRouteScope } from '../../utils/oauth'
import type { OAuthGrantDoc } from '../models/OAuth'
import { adminAuth } from './firebaseAdmin'
import { grantOfToken } from './oauthStore'

/** The token of an application, or null when the request brings a session of the site or nothing. */
export function oauthTokenOf(event: H3Event): string | null {
  const header = event.node.req.headers.authorization
  const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : ''
  return token.startsWith(OAUTH_ACCESS_PREFIX) ? token : null
}

const ACCOUNT_TTL_MS = 60_000
const accounts = new Map<string, { until: number; account: UserRecord }>()

async function accountOf(uid: string): Promise<UserRecord | null> {
  const hit = accounts.get(uid)
  if (hit && hit.until > Date.now()) return hit.account
  try {
    const account = await adminAuth().getUser(uid)
    if (accounts.size >= 2_000) accounts.clear()
    accounts.set(uid, { until: Date.now() + ACCOUNT_TTL_MS, account })
    return account
  } catch (error) {
    if ((error as { code?: string }).code === 'auth/user-not-found') return null
    throw error
  }
}

const refuse = (statusCode: number, code: string, statusMessage: string) =>
  createError({ statusCode, statusMessage, data: { code } })

export interface OAuthSession {
  grant: OAuthGrantDoc
  scopes: string[]
  expiresAt: Date
  account: UserRecord
}

/** The account behind an application's token, when the token may make this request. */
export async function requireOAuthSession(event: H3Event, token: string): Promise<OAuthSession> {
  const needed = oauthRouteScope(
    event.method ?? event.node.req.method ?? 'GET',
    event.path ?? event.node.req.url ?? ''
  )
  if (!needed) throw refuse(403, 'not_available', 'Not available to connected applications')
  let found
  let account
  try {
    found = await grantOfToken(token)
    account = found && (await accountOf(found.grant.uid))
  } catch (error) {
    console.error('[oauth] session check failed', error instanceof Error ? error.message : 'error')
    throw refuse(503, 'temporarily_unavailable', 'Try again in a moment')
  }
  // Closing every session of the account (a new password, for one) also ends what it connected before.
  const validSince = account?.tokensValidAfterTime ? Date.parse(account.tokensValidAfterTime) : NaN
  if (
    !found ||
    !account ||
    account.disabled ||
    (Number.isFinite(validSince) && found.grant.createdAt.getTime() < validSince)
  )
    throw refuse(401, 'auth_required', 'Invalid token')
  if (!found.scopes.includes(needed))
    throw refuse(403, 'insufficient_scope', `Needs the ${needed} permission`)
  return { ...found, account }
}
