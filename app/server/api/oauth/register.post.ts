// An application registers itself (RFC 7591). It gets an id and no secret: PKCE protects the exchange.
import { OAUTH_SCOPES } from '../../../utils/oauth'
import { allowRegister, oauthBody, oauthReply } from '../../utils/oauthReply'
import { registerClient } from '../../utils/oauthStore'

export default defineEventHandler(event =>
  oauthReply(
    event,
    async () => {
      const body = await oauthBody(event)
      const client = await registerClient(body)
      setResponseStatus(event, 201)
      return {
        client_id: client._id,
        client_id_issued_at: Math.floor(client.createdAt.getTime() / 1000),
        client_name: client.name,
        redirect_uris: body.redirect_uris,
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
        token_endpoint_auth_method: 'none',
        scope: OAUTH_SCOPES.join(' '),
      }
    },
    allowRegister
  )
)
