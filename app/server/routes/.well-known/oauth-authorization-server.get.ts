// How an application asks for access to an account (RFC 8414). docs/api/OAUTH.md.
import { OAUTH_CONSENT_PATH, OAUTH_ISSUER, OAUTH_SCOPES } from '../../../utils/oauth'

export default defineEventHandler(event => {
  setResponseHeader(event, 'cache-control', 'public, max-age=3600')
  setResponseHeader(event, 'access-control-allow-origin', '*')
  return {
    issuer: OAUTH_ISSUER,
    authorization_endpoint: `${OAUTH_ISSUER}${OAUTH_CONSENT_PATH}`,
    token_endpoint: `${OAUTH_ISSUER}/api/oauth/token`,
    registration_endpoint: `${OAUTH_ISSUER}/api/oauth/register`,
    revocation_endpoint: `${OAUTH_ISSUER}/api/oauth/revoke`,
    scopes_supported: [...OAUTH_SCOPES],
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    token_endpoint_auth_methods_supported: ['none'],
    revocation_endpoint_auth_methods_supported: ['none'],
    code_challenge_methods_supported: ['S256'],
    authorization_response_iss_parameter_supported: true,
    service_documentation: `${OAUTH_ISSUER}/buscar-con-ia#tu-cuenta`,
  }
})
