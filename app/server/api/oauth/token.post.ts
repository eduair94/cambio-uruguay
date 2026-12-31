// The application exchanges its code, or its refresh token, for tokens.
import { oauthBody, oauthReply } from '../../utils/oauthReply'
import { tokenRequest } from '../../utils/oauthStore'

export default defineEventHandler(event =>
  oauthReply(event, async () => tokenRequest(await oauthBody(event)))
)
