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

/**
 * The order a card was last sent for and whose result this browser has not seen: written BEFORE the
 * card is sent and dropped with the answer. A reload or a second tab asks about it instead of making
 * another order, which is the one way to charge the same person twice.
 */
export const AD_FREE_CARD_TRY_KEY = 'cu_adfree_card'
const CARD_TRY_MAX_AGE_MS = 86_400_000

export function readCardTry(now = Date.now()): string | null {
  try {
    const { orderId, at } = JSON.parse(storage()?.getItem(AD_FREE_CARD_TRY_KEY) ?? 'null') ?? {}
    const recent = typeof at === 'number' && now - at >= 0 && now - at < CARD_TRY_MAX_AGE_MS
    return recent && typeof orderId === 'string' && /^[a-f0-9]{24}$/.test(orderId) ? orderId : null
  } catch {
    return null
  }
}

export function rememberCardTry(orderId: string, now = Date.now()) {
  try {
    storage()?.setItem(AD_FREE_CARD_TRY_KEY, JSON.stringify({ orderId, at: now }))
  } catch {
    // Without storage a reload cannot ask; the order's own lock still holds in this page.
  }
}

/** Only the try that was answered: another tab may have sent a card since. */
export function forgetCardTry(orderId: string, now = Date.now()) {
  if (readCardTry(now) !== orderId) return
  try {
    storage()?.removeItem(AD_FREE_CARD_TRY_KEY)
  } catch {
    // It expires on its own.
  }
}

export function forgetClaim(orderId: string, now = Date.now()) {
  write(readClaims(now).filter(c => c.orderId !== orderId))
}
