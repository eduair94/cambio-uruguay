// The applications this account gave access to.
import { oauthDestination, type OAuthConnectedApp } from '../../../../utils/oauth'
import { requireUser } from '../../../utils/auth'
import { listGrants } from '../../../utils/oauthStore'

export default defineEventHandler(async (event): Promise<OAuthConnectedApp[]> => {
  const { uid } = await requireUser(event)
  setResponseHeader(event, 'cache-control', 'private, no-store')
  return (await listGrants(uid)).map(grant => ({
    id: grant._id,
    name: grant.clientName,
    destination: oauthDestination(grant.redirectUri),
    scopes: grant.scopes,
    createdAt: grant.createdAt.toISOString(),
    lastUsedAt: grant.lastUsedAt.toISOString(),
  }))
})
