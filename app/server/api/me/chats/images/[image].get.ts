import { chatIdParam, chatOwner, readImage } from '../../../../utils/assistantChats'

/** A picture of one of the caller's conversations. */
export default defineEventHandler(async event => {
  const uid = await chatOwner(event)
  const data = await readImage(uid, chatIdParam(getRouterParam(event, 'image')))
  if (!data) throw createError({ statusCode: 404, statusMessage: 'Picture not found' })
  return { data }
})
