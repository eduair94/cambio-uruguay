import { chatIdParam, chatOwner, deleteChat } from '../../../utils/assistantChats'

export default defineEventHandler(async event => {
  const uid = await chatOwner(event)
  await deleteChat(uid, chatIdParam(getRouterParam(event, 'id')))
  return { ok: true }
})
