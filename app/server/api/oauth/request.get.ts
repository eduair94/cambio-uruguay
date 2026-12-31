// The consent page asks who wants access and to what. It gives nothing yet.
import {
  oauthDestination,
  oauthRedirectTo,
  type OAuthRequestFault,
  type OAuthRequestView,
} from '../../../utils/oauth'
import { oauthReply } from '../../utils/oauthReply'
import { readAuthorization } from '../../utils/oauthStore'

export default defineEventHandler(event =>
  oauthReply(event, async (): Promise<OAuthRequestView | OAuthRequestFault> => {
    const request = await readAuthorization(getQuery(event))
    if ('error' in request) {
      const destination = oauthDestination(request.redirectUri)
      return {
        destination,
        // Anyone registers any address: leaving by itself for one we do not know would lend this
        // site's name to it (RFC 9700, 4.11.2).
        leaves: destination.known !== null || destination.kind === 'device',
        redirectTo: oauthRedirectTo(request.redirectUri, {
          error: request.error.code,
          error_description: request.error.message,
          state: request.state,
        }),
      }
    }
    return {
      client: request.client.name,
      destination: oauthDestination(request.redirectUri),
      scopes: request.scopes,
    }
  })
)
