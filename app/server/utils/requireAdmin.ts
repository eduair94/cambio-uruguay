import { createError, type H3Event } from 'h3'
import { requireUser, type AuthedUser } from './auth'

/**
 * Owner-only gate, on top of the ordinary Firebase bearer check.
 *
 * FAILS CLOSED. With `NUXT_ADMIN_EMAILS` unset the answer is 503, never "let everyone through":
 * the one route behind this gate serves the search queries visitors typed, and the failure mode of
 * an open default is that a forgotten env var publishes them. The allowlist is baked from .env at
 * build time via runtimeConfig — pm2's runtime env reads empty in this app, so a `process.env` check
 * here would be undefined in production (the same trap documented on driversIngestToken).
 */
export async function requireAdmin(event: H3Event): Promise<AuthedUser> {
  const user = await requireUser(event)
  // An application the owner connected is never the owner (its token opens only OAUTH_ROUTES anyway).
  if (user.signInProvider === 'oauth') {
    throw createError({ statusCode: 403, statusMessage: 'Forbidden' })
  }
  const raw = String(useRuntimeConfig().adminEmails || '')
  const allow = raw
    .split(/[\s,;]+/)
    .map(s => s.trim().toLowerCase())
    .filter(Boolean)

  if (!allow.length) {
    throw createError({
      statusCode: 503,
      statusMessage: 'Admin allowlist not configured (NUXT_ADMIN_EMAILS)',
    })
  }
  if (!user.email || !allow.includes(user.email.toLowerCase())) {
    throw createError({ statusCode: 403, statusMessage: 'Forbidden' })
  }
  // The allowlist names an ADDRESS, so the session has to prove it owns that address. Email and
  // password sign-up is open: without this, registering an allowlisted address that has no account
  // yet (unverified) was enough to pass. Google sessions are always verified.
  if (user.anonymous || !user.emailVerified) {
    throw createError({ statusCode: 403, statusMessage: 'Forbidden' })
  }
  // The checks above trust what the token SAYS about the account, and since 2026-11-30 that is not
  // enough: the service-account key of this Firebase project leaked in the server intrusion and lives
  // in a Google account nobody can reach to rotate it. Whoever holds that key can create the
  // allowlisted address with `emailVerified: true`, set its password, mint a custom token, or link
  // their own Google account to it — and each of those yields an ID token that passes every check
  // above. None of them yields a Google sign-in BY THE OWNER'S Google account, so that is what the
  // gate requires: this session started with Google (`custom` and `password` are refused) and one of
  // the Google identities it carries is pinned in NUXT_ADMIN_GOOGLE_SUBS.
  if (user.signInProvider !== 'google.com') {
    throw createError({ statusCode: 403, statusMessage: 'Forbidden' })
  }
  const subs = String(useRuntimeConfig().adminGoogleSubs || '')
    .split(/[\s,;]+/)
    .map(s => s.trim())
    .filter(Boolean)
  if (!subs.length) {
    // Fail closed, and say in the server log which identity asked, so the owner can pin it.
    console.warn(
      `[requireAdmin] NUXT_ADMIN_GOOGLE_SUBS is not set; refused admin for Google sub(s) ${user.googleSubs.join(',') || '-'}`
    )
    throw createError({ statusCode: 503, statusMessage: 'Admin identity pin not configured' })
  }
  if (!user.googleSubs.some(sub => subs.includes(sub))) {
    console.warn(
      `[requireAdmin] admin refused: Google sub(s) ${user.googleSubs.join(',') || '-'} not pinned`
    )
    throw createError({ statusCode: 403, statusMessage: 'Forbidden' })
  }
  return user
}

/**
 * The same check, for a PUBLIC route that shows more to the owner: the admin, or `null`.
 *
 * Never throws. No token, an expired token, a non-admin account and an unset allowlist are all the
 * same answer to a public route — the public view — so the route keeps fail-closed semantics
 * without turning a visitor's stale session into an error page.
 */
export async function adminOrNull(event: H3Event): Promise<AuthedUser | null> {
  if (!event.node.req.headers.authorization) return null
  try {
    return await requireAdmin(event)
  } catch {
    return null
  }
}
