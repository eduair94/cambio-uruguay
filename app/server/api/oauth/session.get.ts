// What a token is good for. The MCP server asks before it answers (mcp/src/account.ts).
import { oauthTokenOf, requireOAuthSession } from '../../utils/oauthSession'

export default defineEventHandler(async event => {
  setResponseHeader(event, 'cache-control', 'private, no-store')
  const token = oauthTokenOf(event)
  if (!token) throw createError({ statusCode: 401, statusMessage: 'Missing bearer token' })
  const { grant, scopes, expiresAt } = await requireOAuthSession(event, token)
  return { resource: grant.resource, scopes, expiresAt: expiresAt.toISOString() }
})
