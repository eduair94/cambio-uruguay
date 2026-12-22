import { chatOwner, deleteAllChats } from '../../../utils/assistantChats'

export default defineEventHandler(async event => {
  await deleteAllChats(await chatOwner(event))
  return { ok: true }
})
