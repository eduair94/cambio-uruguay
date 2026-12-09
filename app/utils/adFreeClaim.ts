// app/utils/adFreeClaim.ts
//
// The claim tokens of guest orders (paid without an account, 2026-12-09), kept in this browser
// until the buyer signs in and the order moves to the account (POST /api/me/ad-free/claim). The
// server only keeps the token's hash, so this is the one copy: a cleared browser falls back to the
// payer's verified address (server/utils/adFreeStore.ts → claimByPayerEmail).

export const AD_FREE_CLAIMS_KEY = 'cu_adfree_claims'
/** A guest order nobody claimed in this long is dropped from storage (cash takes days, not weeks). */
export const CLAIM_MAX_AGE_MS = 60 * 86_400_000
const MAX_CLAIMS = 5

export interface StoredClaim {
  orderId: string
  token: string
  at: number
}

/** The valid claims in `raw`, newest first, without the ones older than CLAIM_MAX_AGE_MS. */
export function parseClaims(raw: string | null, now: number): StoredClaim[] {
  if (!raw) return []
  try {
    const list = JSON.parse(raw) as unknown
    if (!Array.isArray(list)) return []
    return list
      .filter(
        (c): c is StoredClaim =>
          Boolean(c) &&
          typeof c.orderId === 'string' &&
          /^[a-f0-9]{24}$/.test(c.orderId) &&
          typeof c.token === 'string' &&
          /^[a-f0-9]{48}$/.test(c.token) &&
          typeof c.at === 'number' &&
          now - c.at >= 0 &&
          now - c.at < CLAIM_MAX_AGE_MS
      )
      .sort((a, b) => b.at - a.at)
      .slice(0, MAX_CLAIMS)
  } catch {
    return []
  }
}

function storage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function write(claims: StoredClaim[]) {
  try {
    if (claims.length) storage()?.setItem(AD_FREE_CLAIMS_KEY, JSON.stringify(claims))
    else storage()?.removeItem(AD_FREE_CLAIMS_KEY)
  } catch {
    // Without storage the order is still claimed by the payer's address.
  }
}

export function readClaims(now = Date.now()): StoredClaim[] {
  return parseClaims(storage()?.getItem(AD_FREE_CLAIMS_KEY) ?? null, now)
}

export function readClaim(orderId: string, now = Date.now()): StoredClaim | null {
  return readClaims(now).find(c => c.orderId === orderId) ?? null
}

export function rememberClaim(orderId: string, token: string, now = Date.now()) {
  write([{ orderId, token, at: now }, ...readClaims(now).filter(c => c.orderId !== orderId)])
}

export function forgetClaim(orderId: string, now = Date.now()) {
  write(readClaims(now).filter(c => c.orderId !== orderId))
}
