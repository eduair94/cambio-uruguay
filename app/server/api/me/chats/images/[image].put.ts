import { MAX_IMAGE_BYTES } from '../../../../../utils/assistantImages'
import { chatIdParam, chatOwner, writeImage } from '../../../../utils/assistantChats'
import { readBoundedJsonBody } from '../../../../utils/boundedJsonBody'

export default defineEventHandler(async event => {
  const uid = await chatOwner(event)
  const id = chatIdParam(getRouterParam(event, 'image'))
  const body = await readBoundedJsonBody(event, {
    // Base64 grows 4/3.
    maxBytes: Math.ceil(MAX_IMAGE_BYTES * 1.34) + 1_000,
    timeoutMs: 30_000,
    fail: statusCode => createError({ statusCode, statusMessage: 'Invalid picture' }),
  })
  await writeImage(uid, id, (body as { data?: unknown } | null)?.data)
  return { ok: true }
})
