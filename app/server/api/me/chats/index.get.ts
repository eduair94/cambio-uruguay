import { chatOwner, listChats } from '../../../utils/assistantChats'

/** The list of the caller's conversations, without what they say. */
export default defineEventHandler(async event => ({
  chats: await listChats(await chatOwner(event)),
}))
