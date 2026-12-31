// The consent page asks who wants access and to what. It gives nothing yet.
import { oauthDestination, oauthRedirectTo, type OAuthRequestView } from '../../../utils/oauth'
import { oauthReply } from '../../utils/oauthReply'
import { readAuthorization } from '../../utils/oauthStore'

export default defineEventHandler(event =>
  oauthReply(event, async (): Promise<OAuthRequestView | { redirectTo: string }> => {
    const request = await readAuthorization(getQuery(event))
    if ('error' in request)
      return {
        redirectTo: oauthRedirectTo(request.redirectUri, {
          error: request.error.code,
          error_description: request.error.message,
          state: request.state,
        }),
      }
    return {
      client: request.client.name,
      destination: oauthDestination(request.redirectUri),
      scopes: request.scopes,
    }
  })
)
