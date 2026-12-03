// A detailed review of the site, from /opinion-detallada (utils/siteReview.ts): closed-list answers,
// bounded texts and up to three screenshots as data URLs.
//
// Anonymous, like the suggestion box (site-feedback.post.ts): a honeypot, a per-IP limit kept in
// memory (no IP is stored) and closed lists for every answer. And because this form accepts files,
// also the proof of work of the guest alerts (utils/proofOfWork.ts) and a hard cap on the request
// body, read before anything is parsed (h3's readBody has none).
//
// Screenshots are checked by their bytes, never by the type they declare, and stripped of metadata
// (server/utils/reviewShots.ts). The review is stored first; then the owner gets an email with
// the screenshots attached (runtimeConfig.feedback.to) and a short Telegram notice. Neither can fail
// the request: losing the email must not lose the review.
import mongoose from 'mongoose'
import { connectDb } from '../../utils/db'
import { SiteReviewModel } from '../../models/SiteReview'
import { SiteReviewShotModel } from '../../models/SiteReviewShot'
import { spendPow } from '../../models/PowSpend'
import { carContactRateOk } from '../../utils/carContacts'
import { readBoundedJsonBody } from '../../utils/boundedJsonBody'
import { isMailerConfigured, sendMail } from '../../utils/mailer'
import { powKey, powSecretFrom, verifySolution } from '../../utils/proofOfWork'
import { validateReviewShots } from '../../utils/reviewShots'
import { escapeTelegramMarkdown, sendTelegram } from '../../utils/telegram'
import {
  SITE_REVIEW_BODY_MAX_BYTES,
  SITE_REVIEW_SECTIONS,
  sanitizeSiteReview,
  siteReviewEmail,
} from '../../../utils/siteReview'

const perMinute = new Map<string, { count: number; resetAt: number }>()
const perDay = new Map<string, { count: number; resetAt: number }>()
/** Shared cap on emails + Telegram notices, so a burst cannot flood the inbox. */
const notices = new Map<string, { count: number; resetAt: number }>()

const EXTENSION = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' } as const

export default defineEventHandler(async event => {
  setResponseHeaders(event, {
    'cache-control': 'no-store',
    'x-robots-tag': 'noindex',
    'referrer-policy': 'no-referrer',
  })
  const body = (await readBoundedJsonBody(event, {
    maxBytes: SITE_REVIEW_BODY_MAX_BYTES,
    // A slow phone connection needs time for three screenshots.
    timeoutMs: 60_000,
    fail: status =>
      createError({
        statusCode: status,
        statusMessage: status === 413 ? 'Review too large' : 'Invalid review',
      }),
  })) as Record<string, unknown> | null
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw createError({ statusCode: 400, statusMessage: 'Invalid review' })
  // Honeypot: a person never sees the field.
  if (body.website) return { ok: true }

  const ip = getRequestIP(event, { xForwardedFor: true }) || 'unknown'
  if (!carContactRateOk(perMinute, ip, 3, 60_000) || !carContactRateOk(perDay, ip, 15, 86_400_000))
    throw createError({ statusCode: 429, statusMessage: 'Too many reviews' })

  const key = powKey(powSecretFrom(useRuntimeConfig()))
  if (!key) throw createError({ statusCode: 503, statusMessage: 'Bot check unavailable' })
  const pow = body.pow as { signature?: string } | undefined
  const verdict = verifySolution(key, pow)
  // 403 with the reason: the form asks for a new challenge and tries once more.
  if (verdict !== 'ok')
    throw createError({ statusCode: 403, statusMessage: `bot-check:${verdict}` })

  const shots = validateReviewShots(body.shots)
  // `shot:<reason>:<index>`: the page names the screenshot that was refused and why.
  if ('error' in shots)
    throw createError({ statusCode: 400, statusMessage: `shot:${shots.error}:${shots.index}` })
  const result = sanitizeSiteReview(body, shots.shots.length)
  if ('error' in result)
    throw createError({ statusCode: 400, statusMessage: `Invalid review: ${result.error}` })
  const record = result.record
  const userAgent = record.technical
    ? String(getRequestHeader(event, 'user-agent') || '').slice(0, 300) || null
    : null

  await connectDb()
  if (!(await spendPow(String(pow?.signature))))
    throw createError({ statusCode: 403, statusMessage: 'bot-check:reused' })

  const reviewId = new mongoose.Types.ObjectId()
  const shotDocs = shots.shots.map(shot => ({
    _id: new mongoose.Types.ObjectId(),
    reviewId,
    mime: shot.mime,
    bytes: shot.data.length,
    data: shot.data,
  }))
  if (shotDocs.length) await SiteReviewShotModel.insertMany(shotDocs)
  let created
  try {
    created = await SiteReviewModel.create({
      _id: reviewId,
      ...record,
      shotIds: shotDocs.map(shot => shot._id),
      userAgent,
      emailed: false,
    })
  } catch (error) {
    // No review, no orphan screenshots (they would otherwise wait 180 days for the TTL).
    if (shotDocs.length) await SiteReviewShotModel.deleteMany({ reviewId }).catch(() => undefined)
    throw error
  }

  if (carContactRateOk(notices, 'owner', 30, 3_600_000)) {
    const config = useRuntimeConfig()
    const to = String((config.feedback as { to?: string } | undefined)?.to || '')
    const mail = siteReviewEmail(record, {
      at: created.createdAt,
      shots: shotDocs.length,
      userAgent,
    })
    if (to && isMailerConfigured()) {
      sendMail({
        to,
        ...mail,
        ...(record.email ? { replyTo: record.email } : {}),
        attachments: shotDocs.map((shot, index) => ({
          filename: `captura-${index + 1}.${EXTENSION[shot.mime]}`,
          content: shot.data,
          contentType: shot.mime,
        })),
      })
        .then(() => SiteReviewModel.updateOne({ _id: reviewId }, { emailed: true }))
        .catch(error => console.error('[site-review] email failed', error))
    }
    const chatId = String(config.telegram?.adminChatId || '')
    if (chatId) {
      const section =
        SITE_REVIEW_SECTIONS.find(option => option.value === record.section)?.label ?? 'sin sección'
      const first = Object.values(record.texts)[0]?.slice(0, 300) ?? ''
      void sendTelegram(
        chatId,
        escapeTelegramMarkdown(
          `Opinión detallada (${section}, ${shotDocs.length} capturas)${first ? `\n\n${first}` : ''}`
        )
      )
    }
  }

  return { ok: true }
})
