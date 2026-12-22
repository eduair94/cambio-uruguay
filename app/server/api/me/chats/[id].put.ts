import { MAX_CHAT_BYTES, readChat } from '../../../../utils/assistantChats'
import { chatIdParam, chatOwner, writeChat } from '../../../utils/assistantChats'
import { readBoundedJsonBody } from '../../../utils/boundedJsonBody'

/** Saves the caller's copy of a conversation, joined with the one in the account. */
export default defineEventHandler(async event => {
  const uid = await chatOwner(event)
  const id = chatIdParam(getRouterParam(event, 'id'))
  const body = await readBoundedJsonBody(event, {
    // Room for the escapes a browser's JSON may use where ours would not.
    maxBytes: MAX_CHAT_BYTES * 1.2,
    timeoutMs: 20_000,
    fail: statusCode => createError({ statusCode, statusMessage: 'Invalid conversation' }),
  })
  const chat = readChat(body, Date.now())
  if (!chat || chat.id !== id)
    throw createError({ statusCode: 400, statusMessage: 'Invalid conversation' })
  return writeChat(uid, chat)
})
