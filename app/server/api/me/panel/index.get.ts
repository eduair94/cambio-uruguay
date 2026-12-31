// The panel of the signed-in account: what it follows, the counts and one page of homes.
import { panelQueryOf } from '../../../../utils/propertyPanel'
import { connectDb } from '../../../utils/db'
import { panelSession } from '../../../utils/propertyPanelFollows'
import { panelReply } from '../../../utils/propertyPanelReply'

export default defineEventHandler(async event => {
  const { uid, plan } = await panelSession(event)
  await connectDb()
  return panelReply(uid, plan, panelQueryOf(getQuery(event)))
})
