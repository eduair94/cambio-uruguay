// POST /api/me/marketing-consent { granted, path?, locale? } — the account's switch for promotional
// email. Granting needs a VERIFIED address (proof that the person asking owns it); withdrawing never
// needs anything. The text stored as agreed is the current version's, in the page's language.
import { requireUser } from '../../../utils/auth'
import {
  grantMarketingConsent,
  marketingConsentStatus,
  withdrawMarketingConsent,
} from '../../../utils/marketingConsent'
import { consentPath, marketingLang } from '../../../../utils/marketingConsent'

export default defineEventHandler(async event => {
  const user = await requireUser(event)
  setResponseHeader(event, 'cache-control', 'private, no-store')
  const body = ((await readBody(event).catch(() => null)) ?? {}) as Record<string, unknown>
  if (typeof body.granted !== 'boolean') {
    throw createError({ statusCode: 400, statusMessage: 'Falta la decisión.' })
  }
  if (user.anonymous || !user.email) {
    throw createError({ statusCode: 400, statusMessage: 'Tu cuenta no tiene correo.' })
  }
  if (!body.granted) {
    await withdrawMarketingConsent({ email: user.email }, 'account')
  } else {
    if (!user.emailVerified) {
      throw createError({
        statusCode: 403,
        statusMessage: 'Verificá tu correo antes de activar este permiso.',
      })
    }
    await grantMarketingConsent({
      email: user.email,
      uid: user.uid,
      lang: marketingLang(body.locale),
      source: 'account',
      path: consentPath(body.path),
    })
  }
  return { status: await marketingConsentStatus(user.email) }
})
