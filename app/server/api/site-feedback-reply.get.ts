// Was this message of the suggestion box answered, and from where? The daily task asks before it works
// on one: an answer that came from outside the site (`basis: 'web'`) means the site still lacks it.
import { SiteFeedbackModel } from '../models/SiteFeedback'
import { connectDb } from '../utils/db'
import { messageDate, requireReplyToken } from '../utils/feedbackReply'

export default defineEventHandler(async event => {
  requireReplyToken(event)
  setResponseHeader(event, 'cache-control', 'private, no-store')
  const createdAt = messageDate(getQuery(event).at)
  await connectDb()
  const found = await SiteFeedbackModel.find({ createdAt })
    .select({ repliedAt: 1, replyText: 1, autoAnswer: 1 })
    .limit(2)
    .lean()
  if (found.length !== 1) throw createError({ statusCode: 404, statusMessage: 'no message' })
  const { repliedAt, replyText, autoAnswer } = found[0]!
  const auto = repliedAt && autoAnswer?.status === 'sent' ? autoAnswer : null
  return {
    answered: Boolean(repliedAt),
    text: replyText ?? null,
    auto: auto && { basis: auto.basis, sources: auto.sources },
  }
})
