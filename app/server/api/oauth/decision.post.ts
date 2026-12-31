// The reader accepts or refuses, with the session of the site: the token of an application is refused
// here because this route is not in OAUTH_ROUTES. The whole request is read again from the start.
import { oauthRedirectTo } from '../../../utils/oauth'
import { requireUser } from '../../utils/auth'
import { oauthBody, oauthReply } from '../../utils/oauthReply'
import { issueCode, readAuthorization } from '../../utils/oauthStore'

export default defineEventHandler(async event => {
  const { uid, anonymous } = await requireUser(event)
  if (anonymous) throw createError({ statusCode: 403, statusMessage: 'An account is required' })
  return oauthReply(event, async () => {
    const body = await oauthBody(event)
    const query = body.request && typeof body.request === 'object' ? body.request : {}
    const request = await readAuthorization(query as Record<string, unknown>)
    const { redirectUri, state } = request
    if ('error' in request || body.approve !== true) {
      const error = 'error' in request ? request.error.code : 'access_denied'
      return { redirectTo: oauthRedirectTo(redirectUri, { error, state }) }
    }
    const scopes = request.scopes.filter(
      scope => scope === 'account:read' || body.allowChanges === true
    )
    const code = await issueCode(uid, request, scopes)
    return { redirectTo: oauthRedirectTo(redirectUri, { code, state }) }
  })
})
