// The permission to receive promotional email, stored (models/MarketingConsent.ts). Every way in
// and out goes through here, so the rules live in one place:
//   - a box ticked on the newsletter form waits for that list's double opt-in (`pending`), because
//     anyone can type someone else's address there; the confirmation link grants both;
//   - a signed-in account with a VERIFIED address grants it directly (the address is proven);
//   - a withdrawal always wins, from the account or the one-click link of any email, and is never
//     undone by a later sync or a stale form;
//   - asking again after a withdrawal is a new permission, with the text of the current version.
import { MarketingConsentModel } from '../models/MarketingConsent'
import {
  consentProof,
  type MarketingLang,
  type MarketingSource,
  type MarketingStatus,
} from '../../utils/marketingConsent'
import { connectDb } from './db'
import { newToken, normalizeEmail } from './newsletter'

export interface ConsentRequest {
  email: string
  uid?: string | null
  lang: MarketingLang
  source: MarketingSource
  path: string | null
}

/** The box was ticked on a form anyone can fill: kept until the address confirms. */
export async function requestMarketingConsent(req: ConsentRequest): Promise<void> {
  await connectDb()
  const email = normalizeEmail(req.email)
  const current = await MarketingConsentModel.findOne({ email }, { status: 1 }).lean()
  // Already granted: a second form changes nothing (and must not downgrade it to pending).
  if (current?.status === 'granted') return
  await MarketingConsentModel.updateOne(
    { email },
    {
      $set: {
        status: 'pending',
        ...consentProof(req.lang, req.source, req.path),
        requestedAt: new Date(),
        ...(req.uid ? { uid: req.uid } : {}),
      },
      $setOnInsert: { email, unsubToken: newToken() },
    },
    { upsert: true }
  )
}

/** The newsletter's confirmation link proved the address: a pending permission becomes valid. */
export async function confirmPendingMarketingConsent(email: string): Promise<boolean> {
  await connectDb()
  const res = await MarketingConsentModel.updateOne(
    { email: normalizeEmail(email), status: 'pending' },
    { $set: { status: 'granted', grantedAt: new Date(), withdrawnAt: null, withdrawnVia: null } }
  )
  return res.modifiedCount === 1
}

/** A signed-in account with a verified address: granted at once, with its proof. */
export async function grantMarketingConsent(req: ConsentRequest): Promise<void> {
  await connectDb()
  const email = normalizeEmail(req.email)
  const now = new Date()
  await MarketingConsentModel.updateOne(
    { email, status: { $ne: 'granted' } },
    {
      $set: {
        status: 'granted',
        ...consentProof(req.lang, req.source, req.path),
        requestedAt: now,
        grantedAt: now,
        withdrawnAt: null,
        withdrawnVia: null,
        ...(req.uid ? { uid: req.uid } : {}),
      },
      $setOnInsert: { email, unsubToken: newToken() },
    },
    { upsert: true }
  ).catch(async error => {
    // Already granted (the filter excluded it, the upsert collided on the unique address).
    if ((error as { code?: number })?.code !== 11000) throw error
  })
}

export async function withdrawMarketingConsent(
  filter: { email: string } | { unsubToken: string },
  via: 'account' | 'email-link' | 'brevo'
): Promise<boolean> {
  await connectDb()
  const query =
    'email' in filter ? { email: normalizeEmail(filter.email) } : { unsubToken: filter.unsubToken }
  const res = await MarketingConsentModel.updateOne(
    { ...query, status: { $ne: 'withdrawn' } },
    { $set: { status: 'withdrawn', withdrawnAt: new Date(), withdrawnVia: via } }
  )
  return res.modifiedCount === 1
}

export async function marketingConsentStatus(email: string): Promise<MarketingStatus | null> {
  await connectDb()
  const doc = await MarketingConsentModel.findOne(
    { email: normalizeEmail(email) },
    { status: 1 }
  ).lean()
  return doc?.status ?? null
}

export const validMarketingUnsubToken = (token: unknown): token is string =>
  typeof token === 'string' && /^[a-f\d]{48}$/.test(token)

export async function marketingUnsubscribeInfo(token: string) {
  await connectDb()
  return MarketingConsentModel.findOne({ unsubToken: token }, { status: 1, lang: 1 }).lean()
}
