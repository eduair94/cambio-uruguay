// The ad-free donation ledger: applies what a provider says about a payment and keeps
// `User.adFreeUntil` equal to what the approved payments add up to. Every entry point (the return
// page's confirm, both webhooks) ends here, so the rules live in one place:
//   - a payment that does not match its order (currency, amount, reference) grants nothing;
//   - `approvedAt` is set once, the first time a payment is seen approved;
//   - the period is recomputed from scratch, so a repeated webhook changes nothing and a refund
//     removes exactly its own twelve months.
import { AdFreeDonationModel } from '../models/AdFreeDonation'
import { AdFreeOrderModel } from '../models/AdFreeOrder'
import { UserModel } from '../models/User'
import {
  adFreeTier,
  computeAdFreeUntil,
  empresaUntil,
  formatAdFreeAmount,
  isAdFreeActive,
  type AdFreeCurrency,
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

export interface AdFreeDonationSummary {
  provider: AdFreeProvider
  amount: number
  currency: AdFreeCurrency
  status: DonationStatus
  approvedAt: string | null
  createdAt: string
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
  donations: AdFreeDonationSummary[]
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
    { approvedAt: 1 }
  ).lean()
  const until = computeAdFreeUntil(approved.map(d => ({ approvedAt: d.approvedAt as Date })))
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
  const [user, donations] = await Promise.all([
    UserModel.findById(uid, { adFreeUntil: 1 }).lean(),
    AdFreeDonationModel.find({ uid }).sort({ createdAt: -1 }).limit(50).lean(),
  ])
  const until = user?.adFreeUntil ? new Date(user.adFreeUntil) : null
  const complimentary = Boolean(opts.complimentary)
  const active = complimentary || isAdFreeActive(until)
  // The newest fifty are enough: the threshold is reached with one or two donations.
  const empresa = empresaUntil(
    donations
      .filter(d => d.status === 'approved' && d.approvedAt)
      .map(d => ({ amount: d.amount, currency: d.currency, approvedAt: d.approvedAt as Date }))
  )
  return {
    active,
    // The client hint stores this date; a far one keeps an owner's page loads from waiting.
    until: complimentary ? COMPLIMENTARY_UNTIL : until ? until.toISOString() : null,
    complimentary,
    tier: adFreeTier({ active, complimentary, empresaUntil: empresa }),
    empresaUntil: complimentary || !empresa ? null : empresa.toISOString(),
    donations: donations.map(d => ({
      provider: d.provider,
      amount: d.amount,
      currency: d.currency,
      status: d.status,
      approvedAt: d.approvedAt ? new Date(d.approvedAt).toISOString() : null,
      createdAt: new Date(d.createdAt).toISOString(),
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
      },
      $setOnInsert: { orderId: order._id, uid: order.uid, provider: p.provider, approvedAt: null },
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
  const until = await recomputeUser(order.uid)
  // The Empresa tier includes the API's business plan: a donation that reaches it (or a refund
  // that loses it) moves the account's keys. Never decides or fails the confirmation.
  if (newlyApproved || before?.status !== p.status) void syncApiKeyPlans(order.uid)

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

function dateEs(d: Date): string {
  return d.toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Montevideo',
  })
}

async function notify(
  uid: string,
  p: ProviderPayment,
  until: Date | null,
  kind: 'approved' | 'lost'
): Promise<void> {
  const adminChatId = (useRuntimeConfig().telegram as { adminChatId?: string })?.adminChatId
  const provider = p.provider === 'mercadopago' ? 'Mercado Pago' : 'PayPal'
  if (adminChatId) {
    // Plain words only: sendTelegram uses Markdown and nothing here needs it.
    const text =
      kind === 'approved'
        ? `Nuevo aporte sin anuncios: ${formatAdFreeAmount(p.amount, p.currency)} por ${provider}.`
        : `Aporte sin anuncios devuelto o desconocido (${p.status}): ${formatAdFreeAmount(p.amount, p.currency)} por ${provider}.`
    await sendTelegram(adminChatId, text.replace(/[_*`[\]]/g, ''))
  }
  if (kind !== 'approved' || !until || !isMailerConfigured()) return
  const user = await UserModel.findById(uid, { email: 1 }).lean()
  if (!user?.email) return
  const siteUrl = String(useRuntimeConfig().public.siteUrl || 'https://cambio-uruguay.com')
  const page = `${siteUrl}/cuenta/sin-publicidad`
  await sendMail({
    to: user.email,
    ...adFreeThanksEmail({
      amount: formatAdFreeAmount(p.amount, p.currency),
      provider,
      until: dateEs(until),
      pageUrl: page,
    }),
  })
}
