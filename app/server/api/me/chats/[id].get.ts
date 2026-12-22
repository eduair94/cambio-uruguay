import { chatIdParam, chatOwner, readAccountChat } from '../../../utils/assistantChats'

export default defineEventHandler(async event => {
  const uid = await chatOwner(event)
  const found = await readAccountChat(uid, chatIdParam(getRouterParam(event, 'id')))
  if (!found) throw createError({ statusCode: 404, statusMessage: 'Chat not found' })
  return found
})
