// The application gives its access back (RFC 7009). An unknown token answers the same as a known one.
import { oauthBody, oauthReply } from '../../utils/oauthReply'
import { revokeToken } from '../../utils/oauthStore'

export default defineEventHandler(event =>
  oauthReply(event, async () => {
    await revokeToken(await oauthBody(event))
    return {}
  })
)
