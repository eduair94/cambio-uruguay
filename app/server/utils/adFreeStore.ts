// The ad-free donation ledger: applies what a provider says about a payment and keeps
// `User.adFreeUntil` equal to what the approved payments add up to. Every entry point (the return
// page's confirm, both webhooks) ends here, so the rules live in one place:
//   - a payment that does not match its order (currency, amount, reference) grants nothing;
//   - `approvedAt` is set once, the first time a payment is seen approved;
//   - the period is recomputed from scratch, so a repeated webhook changes nothing and a refund
//     removes exactly its own twelve months.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { AdFreeDonationModel } from '../models/AdFreeDonation'
import { AdFreeOrderModel } from '../models/AdFreeOrder'
import { AdFreeSubscriptionModel, type SubscriptionStatus } from '../models/AdFreeSubscription'
import { UserModel } from '../models/User'
import {
  adFreeTier,
  completoUntil,
  computeAdFreeUntil,
  empresaUntil,
  formatAdFreeAmount,
  isAdFreeActive,
  monthsOf,
  orderMonths,
  type AdFreeCurrency,
  type AdFreePlan,
  type AdFreeProvider,
  type AdFreeTier,
  type DonationStatus,
} from '../../utils/adFree'
import { adFreeThanksEmail } from '../../utils/transactionalEmails'
import { checkAgainstOrder, type ProviderPayment } from './adFreeMapping'
import { syncApiKeyPlans } from './apiKeyPlanSync'
import { isComplimentaryAdFree } from './adFreeOwners'
import { connectDb } from './db'
import { isMailerConfigured, sendMail } from './mailer'
import { sendTelegram } from './telegram'
import { forgetFounderCount } from './adFreeFounders'

export interface AdFreeDonationSummary {
  provider: AdFreeProvider
  amount: number
  currency: AdFreeCurrency
  status: DonationStatus
  approvedAt: string | null
  createdAt: string
  /** 1 for a monthly charge, 12 for a one-off donation, 24 for a one-off founder. */
  months: number
}

/** A monthly subscription, by its order (never a provider id): what the cancel button sends. */
export interface AdFreeSubscriptionSummary {
  orderId: string
  provider: AdFreeProvider
  plan: AdFreePlan
  amount: number
  currency: AdFreeCurrency
  status: SubscriptionStatus
  nextChargeAt: string | null
  founder: boolean
}

export interface AdFreeSummary {
  active: boolean
  until: string | null
  /** A site owner's account (server/utils/adFreeOwners.ts): no ads, no date, nothing paid. */
  complimentary: boolean
  /** `empresa` above AD_FREE_EMPRESA_MIN in twelve months (utils/adFree.ts), or a site owner. */
  tier: AdFreeTier
  /** Until when the account stays Empresa; null if it is not (or is a site owner's). */
  empresaUntil: string | null
  /** Until when the account stays Completo or above; null if it is not (or is a site owner's). */
  completoUntil: string | null
  donations: AdFreeDonationSummary[]
  /** Subscriptions that still charge or could (pending, active, paused), newest first. */
  subscriptions: AdFreeSubscriptionSummary[]
}

const COMPLIMENTARY_UNTIL = '2099-12-31T23:59:59.000Z'

/** Whether this session is a site owner's: on the admin or the ad-free allowlist, verified. */
export function sessionIsComplimentary(user: {
  email: string | null
  emailVerified: boolean
  anonymous: boolean
}): boolean {
  const cfg = useRuntimeConfig() as { adminEmails?: unknown; adFreeEmails?: unknown }
  return isComplimentaryAdFree(user, {
    adminEmails: cfg.adminEmails,
    adFreeEmails: cfg.adFreeEmails,
  })
}

export async function recomputeUser(uid: string): Promise<Date | null> {
  const approved = await AdFreeDonationModel.find(
    { uid, status: 'approved', approvedAt: { $ne: null } },
    { approvedAt: 1, months: 1 }
  ).lean()
  const until = computeAdFreeUntil(
    approved.map(d => ({ approvedAt: d.approvedAt as Date, months: d.months }))
  )
  await UserModel.updateOne({ _id: uid }, { $set: { adFreeUntil: until } }, { upsert: true })
  return until
}

/**
 * The account's period. `complimentary` (a site owner, decided by the caller from the session)
 * wins over any date: it is not stored, so taking the address off the list ends it.
 */
export async function adFreeSummary(
  uid: string,
  opts: { complimentary?: boolean } = {}
): Promise<AdFreeSummary> {
  await connectDb()
  const [user, donations, subscriptions] = await Promise.all([
    UserModel.findById(uid, { adFreeUntil: 1 }).lean(),
    AdFreeDonationModel.find({ uid }).sort({ createdAt: -1 }).limit(50).lean(),
    AdFreeSubscriptionModel.find({ uid, status: { $ne: 'cancelled' } })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
  ])
  const until = user?.adFreeUntil ? new Date(user.adFreeUntil) : null
  const complimentary = Boolean(opts.complimentary)
  const active = complimentary || isAdFreeActive(until)
  // The newest fifty are enough: a threshold is reached with one or two donations.
  const approved = donations
    .filter(d => d.status === 'approved' && d.approvedAt)
    .map(d => ({
      amount: d.amount,
      currency: d.currency,
      approvedAt: d.approvedAt as Date,
      months: d.months,
      plan: d.plan,
    }))
  const empresa = empresaUntil(approved)
  const completo = completoUntil(approved)
  return {
    active,
    // The client hint stores this date; a far one keeps an owner's page loads from waiting.
    until: complimentary ? COMPLIMENTARY_UNTIL : until ? until.toISOString() : null,
    complimentary,
    tier: adFreeTier({ active, complimentary, empresaUntil: empresa, completoUntil: completo }),
    empresaUntil: complimentary || !empresa ? null : empresa.toISOString(),
    completoUntil: complimentary || !completo ? null : completo.toISOString(),
    donations: donations.map(d => ({
      provider: d.provider,
      amount: d.amount,
      currency: d.currency,
      status: d.status,
      approvedAt: d.approvedAt ? new Date(d.approvedAt).toISOString() : null,
      createdAt: new Date(d.createdAt).toISOString(),
      months: monthsOf(d),
    })),
    subscriptions: subscriptions.map(s => ({
      orderId: s.orderId,
      provider: s.provider,
      plan: s.plan,
      amount: s.amount,
      currency: s.currency,
      status: s.status,
      nextChargeAt: s.nextChargeAt ? new Date(s.nextChargeAt).toISOString() : null,
      founder: s.founder === true,
    })),
  }
}

/**
 * Store what the provider said about one payment and recompute the owner's period. Returns
 * `newlyApproved` the first time this payment is seen approved (for the thank-you notices), and
 * `matched: false` when the payment does not belong to a known order or does not match it.
 */
export async function applyProviderPayment(
  p: ProviderPayment
): Promise<{ matched: boolean; newlyApproved: boolean; uid: string | null }> {
  await connectDb()
  const order = await AdFreeOrderModel.findById(p.orderId).lean()
  if (!order || order.provider !== p.provider || !checkAgainstOrder(order, p)) {
    console.warn('[ad-free] payment does not match its order', {
      payment: p.id,
      order: p.orderId,
      found: Boolean(order),
    })
    return { matched: false, newlyApproved: false, uid: order?.uid ?? null }
  }

  // The status is what the provider says now; the previous one comes back from the same atomic
  // write, so two handlers racing (the webhook and the return page arrive together) each see a
  // different "before".
  const before = await AdFreeDonationModel.findOneAndUpdate(
    { _id: p.id },
    {
      $set: {
        status: p.status,
        statusDetail: p.statusDetail,
        amount: p.amount,
        currency: p.currency,
        // A guest order keeps the payer's address, to be claimed by a verified session later.
        ...(order.uid === null && p.payerEmail ? { payerEmail: p.payerEmail } : {}),
      },
      $setOnInsert: {
        orderId: order._id,
        uid: order.uid,
        provider: p.provider,
        approvedAt: null,
        // The time comes from the order the server wrote, never from the payment.
        months: p.months ?? orderMonths(order),
        plan: p.plan ?? null,
      },
    },
    { upsert: true, returnDocument: 'before', projection: { status: 1 } }
  ).lean()
  // `approvedAt` is claimed once, by a conditional write: only the handler that actually set it
  // reports a first approval (one thank-you mail, one Telegram notice).
  let newlyApproved = false
  if (p.status === 'approved') {
    const claim = await AdFreeDonationModel.updateOne(
      { _id: p.id, approvedAt: null },
      { $set: { approvedAt: p.approvedAt ?? new Date() } }
    )
    newlyApproved = claim.modifiedCount === 1
  }
  // A guest order has no account yet: nothing to recompute until it is claimed (claimGuestOrder).
  const until = order.uid ? await recomputeUser(order.uid) : null
  // The Empresa tier includes the API's business plan: a donation that reaches it (or a refund
  // that loses it) moves the account's keys. Never decides or fails the confirmation.
  if (order.uid && (newlyApproved || before?.status !== p.status)) void syncApiKeyPlans(order.uid)

  const lost =
    before?.status === 'approved' && (p.status === 'refunded' || p.status === 'charged_back')
  if (newlyApproved || lost) {
    // Notices never decide anything and never fail the confirmation.
    void notify(order.uid, p, until, newlyApproved ? 'approved' : 'lost').catch(error =>
      console.warn('[ad-free] notice failed', error instanceof Error ? error.message : error)
    )
  }
  return { matched: true, newlyApproved, uid: order.uid }
}

// ── Guest orders: pay first, sign in after ─────────────────────────────────────────────────────

/** A new claim token (shown to the buyer's tab once) and the hash the order keeps. */
export function newClaimToken(): { token: string; hash: string } {
  const token = randomBytes(24).toString('hex')
  return { token, hash: claimHashOf(token) }
}

export function claimHashOf(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

/** Whether `token` is the one this guest order was created with (constant time). */
export function claimTokenMatches(hash: string | null | undefined, token: unknown): boolean {
  if (!hash || typeof token !== 'string' || !/^[a-f0-9]{48}$/.test(token)) return false
  const a = Buffer.from(hash, 'hex')
  const b = Buffer.from(claimHashOf(token), 'hex')
  return a.length === b.length && timingSafeEqual(a, b)
}

/**
 * Moves one guest order, and its payments, to `uid`. Idempotent: an order already this account's
 * answers `ok` again; one claimed by another account answers `not_found` (an id must not tell who
 * it belongs to). Sends the thank-you mail for the approved payments it brought over.
 */
export async function claimOrderForUser(orderId: string, uid: string): Promise<'ok' | 'not_found'> {
  await connectDb()
  const claimed = await AdFreeOrderModel.updateOne(
    { _id: orderId, uid: null },
    { $set: { uid, claimedAt: new Date() } }
  )
  if (claimed.modifiedCount !== 1) {
    const order = await AdFreeOrderModel.findById(orderId, { uid: 1 }).lean()
    if (order?.uid !== uid) return 'not_found'
    // A webhook that read the order just before the claim can leave a payment behind: sweep it.
    const stray = await AdFreeDonationModel.updateMany({ orderId, uid: null }, { $set: { uid } })
    if (stray.modifiedCount) {
      await recomputeUser(uid)
      void syncApiKeyPlans(uid)
    }
    return 'ok'
  }
  const moved = await AdFreeDonationModel.find(
    { orderId, uid: null },
    { _id: 1, status: 1, amount: 1, currency: 1, provider: 1 }
  ).lean()
  await AdFreeDonationModel.updateMany({ orderId, uid: null }, { $set: { uid } })
  const until = await recomputeUser(uid)
  void syncApiKeyPlans(uid)
  for (const d of moved.filter(d => d.status === 'approved')) {
    void sendThanks(uid, d.amount, d.currency, d.provider, until).catch(error =>
      console.warn('[ad-free] claim mail failed', error instanceof Error ? error.message : error)
    )
  }
  return 'ok'
}

/**
 * The fallback when the claim token was lost (another device, a cleared tab): approved guest
 * payments whose payer address is this session's VERIFIED address go to the account. One indexed
 * query when there is nothing to claim, which is almost always.
 */
export async function claimByPayerEmail(
  uid: string,
  email: string | null,
  emailVerified: boolean
): Promise<number> {
  if (!email || !emailVerified) return 0
  await connectDb()
  const found = await AdFreeDonationModel.find(
    { uid: null, payerEmail: email.trim().toLowerCase(), status: 'approved' },
    { orderId: 1 }
  )
    .limit(10)
    .lean()
  let claimed = 0
  for (const orderId of new Set(found.map(d => d.orderId))) {
    if ((await claimOrderForUser(orderId, uid)) === 'ok') claimed++
  }
  return claimed
}

/**
 * One guest order opened by an account in another browser: it goes to the account if its payment,
 * approved or still pending (cash), came with the session's VERIFIED address.
 */
export async function claimOrderByPayer(
  orderId: string,
  user: { uid: string; email: string | null; emailVerified: boolean }
): Promise<boolean> {
  if (!user.email || !user.emailVerified) return false
  await connectDb()
  const theirs = await AdFreeDonationModel.exists({
    orderId,
    uid: null,
    payerEmail: user.email.trim().toLowerCase(),
    status: { $in: ['approved', 'pending'] },
  })
  return Boolean(theirs) && (await claimOrderForUser(orderId, user.uid)) === 'ok'
}

/** `1 de diciembre de 2027`, in Montevideo: how every ad-free email writes a date. */
export function dateEs(d: Date): string {
  return d.toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Montevideo',
  })
}

async function notify(
  uid: string | null,
  p: ProviderPayment,
  until: Date | null,
  kind: 'approved' | 'lost'
): Promise<void> {
  // Any payment may take (or a refund give back) a founder's spot: the counter reads again.
  forgetFounderCount()
  const adminChatId = (useRuntimeConfig().telegram as { adminChatId?: string })?.adminChatId
  const provider = p.provider === 'mercadopago' ? 'Mercado Pago' : 'PayPal'
  if (adminChatId) {
    // Plain words only: sendTelegram uses Markdown and nothing here needs it.
    const text =
      kind === 'approved'
        ? `${p.months === 1 ? 'Cobro mensual' : 'Nuevo aporte'} sin anuncios: ${formatAdFreeAmount(p.amount, p.currency)} por ${provider}${uid ? '' : ' (sin cuenta todavía)'}.`
        : `Aporte sin anuncios devuelto o desconocido (${p.status}): ${formatAdFreeAmount(p.amount, p.currency)} por ${provider}.`
    await sendTelegram(adminChatId, text.replace(/[_*`[\]]/g, ''))
  }
  if (kind !== 'approved' || !uid) return
  // A subscription thanks once, for its first charge: a mail every month would be noise.
  if (p.months === 1) {
    const charges = await AdFreeDonationModel.countDocuments({
      orderId: p.orderId,
      approvedAt: { $ne: null },
    })
    if (charges > 1) return
  }
  await sendThanks(uid, p.amount, p.currency, p.provider, until)
}

async function sendThanks(
  uid: string,
  amount: number,
  currency: AdFreeCurrency,
  providerId: AdFreeProvider,
  until: Date | null
): Promise<void> {
  if (!until || !isMailerConfigured()) return
  const user = await UserModel.findById(uid, { email: 1 }).lean()
  if (!user?.email) return
  const siteUrl = String(useRuntimeConfig().public.siteUrl || 'https://cambio-uruguay.com')
  const page = `${siteUrl}/cuenta/sin-publicidad`
  await sendMail({
    to: user.email,
    ...adFreeThanksEmail({
      amount: formatAdFreeAmount(amount, currency),
      provider: providerId === 'mercadopago' ? 'Mercado Pago' : 'PayPal',
      until: dateEs(until),
      pageUrl: page,
    }),
  })
}
