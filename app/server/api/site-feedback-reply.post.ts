// Answers one message of the suggestion box from the site's own address (utils/feedbackReply.ts).
// Who calls it: `currency-feedback-answer` (classes/feedbackanswer/) and the owner's daily task.
// Not for people: `x-reply-token` must be the token derived from the admin token; anything else
// is a 404, like the TikTok ingest route.
//
// The message is found by its exact `createdAt` (the "Fecha" row of the email the owner got) and
// answered at the address the person left, never one from the body. One answer per message: the
// record is claimed before the send and released only when the mail surely did not go out: a server
// that went silent halfway may have delivered it, and a second try would double it.
//
// `auto: true` is an answer no person read: the mail does not quote the message back, or the form would
// carry anybody's text to any address with the site's name on it.
import { SiteFeedbackModel } from '../models/SiteFeedback'
import { connectDb } from '../utils/db'
import {
  REPLY_MAX_AGE_DAYS,
  REPLYABLE_KINDS,
  checkReply,
  messageDate,
  replyCopies,
  replyEmail,
  requireReplyToken,
  wasNotSent,
} from '../utils/feedbackReply'
import { isMailerConfigured, sendMail } from '../utils/mailer'

export default defineEventHandler(async event => {
  requireReplyToken(event)
  const config = useRuntimeConfig()
  setResponseHeader(event, 'cache-control', 'private, no-store')
  if (!isMailerConfigured()) throw createError({ statusCode: 503, statusMessage: 'mailer off' })

  const body = (await readBody<{ at?: unknown; text?: unknown; auto?: unknown }>(event)) ?? {}
  const checked = checkReply(body.text)
  if ('error' in checked) throw createError({ statusCode: 400, statusMessage: checked.error })
  const at = messageDate(body.at)
  if (Date.now() - at.getTime() > REPLY_MAX_AGE_DAYS * 86_400_000) {
    throw createError({ statusCode: 410, statusMessage: 'too old' })
  }

  await connectDb()
  const found = await SiteFeedbackModel.find({
    createdAt: at,
    kind: { $in: REPLYABLE_KINDS },
    email: { $ne: null },
  })
    .select('+email')
    .limit(2)
    .lean()
  if (found.length !== 1) throw createError({ statusCode: 404, statusMessage: 'no message' })
  const record = found[0]!

  const claimed = await SiteFeedbackModel.findOneAndUpdate(
    { _id: record._id, repliedAt: null },
    { $set: { repliedAt: new Date(), replyText: checked.text } }
  )
  if (!claimed) throw createError({ statusCode: 409, statusMessage: 'already answered' })

  const owner = String((config.feedback as { to?: string } | undefined)?.to || '')
  // Hidden copies: the box (where a person's answer lands) and the inboxes of the copy file.
  const bcc = [...new Set([owner, ...(await replyCopies())].filter(Boolean))].join(', ')
  try {
    await sendMail({
      to: record.email!,
      ...replyEmail(record, checked.text, { quote: body.auto !== true }),
      ...(owner ? { replyTo: owner } : {}),
      ...(bcc ? { bcc } : {}),
    })
  } catch (error) {
    console.error('[site-feedback-reply] send failed', error)
    if (!wasNotSent(error)) throw createError({ statusCode: 504, statusMessage: 'unconfirmed' })
    await SiteFeedbackModel.updateOne(
      { _id: record._id },
      { $set: { repliedAt: null, replyText: null } }
    )
    throw createError({ statusCode: 502, statusMessage: 'send failed' })
  }
  return { ok: true }
})
