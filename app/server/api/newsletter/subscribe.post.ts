// Newsletter signup (double opt-in step 1). Validates + normalizes the email,
// upserts a `pending` subscriber with a fresh confirm token, and emails a
// confirmation link. Always returns { ok: true } (no address enumeration).
import { connectDb } from '../../utils/db'
import { NewsletterSubscriberModel } from '../../models/NewsletterSubscriber'
import { isMailerConfigured, sendMail } from '../../utils/mailer'
import {
  buildConfirmEmail,
  isValidEmail,
  newToken,
  normalizeEmail,
  normalizeNewsletterLang,
} from '../../utils/newsletter'
import { requestMarketingConsent } from '../../utils/marketingConsent'
import { consentPath, marketingLang } from '../../../utils/marketingConsent'
import { visitorIp } from '../../utils/ipRateLimit'

// Light in-memory per-IP rate limit (best-effort; resets on server restart).
const hits = new Map<string, { count: number; resetAt: number }>()
const WINDOW_MS = 60_000
const MAX_PER_WINDOW = 5

function rateOk(ip: string): boolean {
  const now = Date.now()
  const rec = hits.get(ip)
  if (!rec || now > rec.resetAt) {
    hits.set(ip, { count: 1, resetAt: now + WINDOW_MS })
    return true
  }
  rec.count += 1
  return rec.count <= MAX_PER_WINDOW
}

export default defineEventHandler(async event => {
  const body = await readBody<{
    email?: string
    locale?: string
    website?: string
    /** The separate, unticked promotions box (utils/marketingConsent.ts): only a literal true. */
    marketing?: unknown
    path?: unknown
  }>(event)

  // Honeypot: bots fill hidden fields. Pretend success, do nothing.
  if (body?.website) return { ok: true }

  const email = normalizeEmail(body?.email ?? '')
  if (!isValidEmail(email)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid email' })
  }
  if (!isMailerConfigured()) {
    throw createError({ statusCode: 503, statusMessage: 'Newsletter temporarily unavailable' })
  }

  const ip = visitorIp(event)
  if (!rateOk(ip)) {
    throw createError({ statusCode: 429, statusMessage: 'Too many requests' })
  }

  const lang = normalizeNewsletterLang(body?.locale)
  await connectDb()

  const marketing = body?.marketing === true
  const existing = await NewsletterSubscriberModel.findOne({ email })
  // Already confirmed → do nothing (don't re-send, don't leak status), unless the promotions box was
  // ticked: that permission still needs this address to confirm, so the link goes out again.
  if (existing?.status === 'confirmed' && !marketing) return { ok: true }
  if (marketing) {
    // Pending until the link below is opened (server/api/newsletter/confirm.get.ts).
    await requestMarketingConsent({
      email,
      lang: marketingLang(lang),
      source: 'newsletter-form',
      path: consentPath(body?.path),
    })
  }

  const confirmToken = newToken()
  const unsubToken = existing?.unsubToken || newToken()
  await NewsletterSubscriberModel.updateOne(
    { email },
    {
      // A confirmed subscriber stays confirmed: only the promotions permission is waiting.
      $set: {
        language: lang,
        status: existing?.status === 'confirmed' ? 'confirmed' : 'pending',
        confirmToken,
        unsubToken,
      },
      $setOnInsert: { email },
    },
    { upsert: true }
  )

  // The link in the e-mail comes from the configured site URL, never from the request: the Host
  // header is the caller's to choose, and a confirmation mail pointing at their host would be
  // a phishing link sent from our domain.
  const origin = String(useRuntimeConfig().public.siteUrl || 'https://cambio-uruguay.com').replace(
    /\/+$/,
    ''
  )
  const confirmUrl = `${origin}/api/newsletter/confirm?token=${confirmToken}`
  const built = buildConfirmEmail(lang, confirmUrl, { marketing })
  try {
    await sendMail({ to: email, subject: built.subject, html: built.html, text: built.text })
  } catch (err) {
    console.error('newsletter confirmation send failed:', err)
    throw createError({ statusCode: 502, statusMessage: 'Could not send confirmation email' })
  }

  return { ok: true }
})
