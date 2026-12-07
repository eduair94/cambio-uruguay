import type { H3Event } from 'h3'
import { adminAuth } from './firebaseAdmin'
import { isMailerConfigured } from './mailer'
import { connectDb } from './db'
import { PushRegistrationModel } from '../models/PushRegistration'
import type { RentalAlertCapabilities } from '../../utils/rentalAlerts'

export interface RentalAlertUser {
  uid: string
  capabilities: RentalAlertCapabilities
}

export function rentalAlertError(code: string, statusCode = 400): Error {
  return Object.assign(new Error(code), { statusCode, data: { code } })
}

/** Identity and address verification come from Firebase, never from a submitted email field. */
export async function requireRentalAlertUser(event: H3Event): Promise<RentalAlertUser> {
  const header = event.node.req.headers.authorization
  if (!header?.startsWith('Bearer ') || header.length > 8192)
    throw rentalAlertError('auth_required', 401)
  try {
    const auth = adminAuth()
    // verifyIdToken(token, true) fetches the account from Google to check revocation, and we read
    // the account again right after for the current address: two round trips in a row, on every
    // open of the alerts dialogs. Verify the signature locally (cached certs), then read the
    // account ONCE and apply the same revocation rule Firebase applies (auth_time before
    // tokensValidAfterTime = revoked), in parallel with the device lookup.
    const decoded = await auth.verifyIdToken(header.slice(7).trim())
    const [account, registration] = await Promise.all([
      auth.getUser(decoded.uid),
      connectDb().then(() => PushRegistrationModel.exists({ uid: decoded.uid })),
    ])
    const validSince = account.tokensValidAfterTime ? Date.parse(account.tokensValidAfterTime) : NaN
    if (Number.isFinite(validSince) && Number(decoded.auth_time) * 1000 < validSince)
      throw Object.assign(new Error('revoked'), { code: 'auth/id-token-revoked' })
    const provider = decoded.firebase?.sign_in_provider
    return {
      uid: decoded.uid,
      capabilities: {
        accountEligible: !account.disabled && Boolean(provider) && provider !== 'anonymous',
        emailAvailable: Boolean(account.email) && isMailerConfigured(),
        emailVerified: Boolean(account.emailVerified),
        email: account.email || null,
        pushAvailable: Boolean(useRuntimeConfig().public?.fcmVapidKey),
        pushRegistered: Boolean(registration),
      },
    }
  } catch (error) {
    const code = String((error as { code?: string }).code || '')
    if (
      [
        'auth/id-token-expired',
        'auth/id-token-revoked',
        'auth/invalid-id-token',
        'auth/argument-error',
        'auth/user-not-found',
        'auth/user-disabled',
      ].includes(code)
    )
      throw rentalAlertError('auth_required', 401)
    throw rentalAlertError('temporarily_unavailable', 503)
  }
}
