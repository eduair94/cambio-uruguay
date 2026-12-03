// A detailed review of the site, from /opinion-detallada (utils/siteReview.ts): closed-list answers,
// bounded texts and up to three screenshots as data URLs.
//
// Anonymous, like the suggestion box (site-feedback.post.ts): a honeypot, a per-IP limit kept in
// memory (no IP is stored) and closed lists for every answer. And because this form accepts files,
// also the proof of work of the guest alerts (utils/proofOfWork.ts) and a hard cap on the request
// body, read before anything is parsed (h3's readBody has none). A body costs memory while it is
// read, so the per-IP limit and a cap on bodies being read at once come BEFORE reading it; and what
// is stored has a daily budget for the whole site (SITE_REVIEW_SHOT_DAILY_BYTES), because a per-IP
// limit alone does not bound what many addresses can pile up for 180 days. Over the budget the
// review is kept without its screenshots and the page says so.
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
  SITE_REVIEW_SHOT_DAILY_BYTES,
  sanitizeSiteReview,
  siteReviewEmail,
} from '../../../utils/siteReview'

const perMinute = new Map<string, { count: number; resetAt: number }>()
const perDay = new Map<string, { count: number; resetAt: number }>()
/** Shared cap on emails + Telegram notices, so a burst cannot flood the inbox. */
const notices = new Map<string, { count: number; resetAt: number }>()

const EXTENSION = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' } as const

/** Bodies being read at once in this process: each one is held in memory until it is parsed. */
const MAX_READING = 6
let reading = 0

/** Bytes of screenshots stored in the last 24 hours, for the whole site. */
async function shotBytesToday(): Promise<number> {
  const [row] = await SiteReviewShotModel.aggregate<{ bytes: number }>([
    { $match: { createdAt: { $gte: new Date(Date.now() - 86_400_000) } } },
    { $group: { _id: null, bytes: { $sum: '$bytes' } } },
  ])
  return row?.bytes ?? 0
}

export default defineEventHandler(async event => {
  setResponseHeaders(event, {
    'cache-control': 'no-store',
    'x-robots-tag': 'noindex',
    'referrer-policy': 'no-referrer',
  })
  // Cloudflare's header first: the client cannot set it, while the leftmost X-Forwarded-For is
  // whatever the client sent.
  const ip =
    String(getRequestHeader(event, 'cf-connecting-ip') || '').trim() ||
    getRequestIP(event, { xForwardedFor: true }) ||
    'unknown'
  if (!carContactRateOk(perMinute, ip, 3, 60_000) || !carContactRateOk(perDay, ip, 15, 86_400_000))
    throw createError({ statusCode: 429, statusMessage: 'Too many reviews' })
  if (reading >= MAX_READING)
    throw createError({ statusCode: 503, statusMessage: 'Busy, try again' })

  reading++
  let body: Record<string, unknown> | null
  try {
    body = (await readBoundedJsonBody(event, {
      maxBytes: SITE_REVIEW_BODY_MAX_BYTES,
      // Three screenshots the browser already shrank are well under a megabyte: 30 s is ~35 KB/s.
      timeoutMs: 30_000,
      fail: status =>
        createError({
          statusCode: status,
          statusMessage: status === 413 ? 'Review too large' : 'Invalid review',
        }),
    })) as Record<string, unknown> | null
  } finally {
    reading--
  }
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw createError({ statusCode: 400, statusMessage: 'Invalid review' })
  // Honeypot: a person never sees the field.
  if (body.website) return { ok: true }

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

  const incoming = shots.shots.reduce((sum, shot) => sum + shot.data.length, 0)
  const shotsDropped =
    incoming > 0 && (await shotBytesToday()) + incoming > SITE_REVIEW_SHOT_DAILY_BYTES
  const kept = shotsDropped ? [] : shots.shots

  const reviewId = new mongoose.Types.ObjectId()
  const shotDocs = kept.map(shot => ({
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
      shotsDropped: shotsDropped ? shots.shots.length : 0,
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
          `Opinión detallada (${section}, ${shotDocs.length} capturas${
            shotsDropped ? `, ${shots.shots.length} sin guardar por el tope diario` : ''
          })${first ? `\n\n${first}` : ''}`
        )
      )
    }
  }

  return shotsDropped ? { ok: true, shotsDropped: true } : { ok: true }
})
