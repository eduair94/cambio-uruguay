// GET /api/me/marketing-consent — whether this account's address gets promotional email
// (utils/marketingConsent.ts). `canGrant` is false without a verified address: the switch then
// explains why instead of failing on click.
import { requireUser } from '../../../utils/auth'
import { marketingConsentStatus } from '../../../utils/marketingConsent'

export default defineEventHandler(async event => {
  const user = await requireUser(event)
  setResponseHeader(event, 'cache-control', 'private, no-store')
  if (user.anonymous || !user.email) return { status: null, canGrant: false }
  return {
    status: await marketingConsentStatus(user.email),
    canGrant: user.emailVerified,
  }
})
