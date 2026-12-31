// The account API as something an application may ask access to (RFC 9728). docs/api/OAUTH.md.
import { OAUTH_API_RESOURCE, OAUTH_ISSUER, OAUTH_SCOPES } from '../../../../../utils/oauth'

export default defineEventHandler(event => {
  setResponseHeader(event, 'cache-control', 'public, max-age=3600')
  setResponseHeader(event, 'access-control-allow-origin', '*')
  return {
    resource: OAUTH_API_RESOURCE,
    resource_name: 'Cambio Uruguay: tu cuenta',
    authorization_servers: [OAUTH_ISSUER],
    scopes_supported: [...OAUTH_SCOPES],
    bearer_methods_supported: ['header'],
  }
})
