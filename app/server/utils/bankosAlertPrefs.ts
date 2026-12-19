// The logged-in user's "new discount" alert preferences for /descuentos-con-tarjeta-uruguay.
//
// Until 2026-12-01 the opt-in rode on PUT /api/me/bankos-cards as `notify`, from a client store
// that swallowed every error: the button could say "Avisos activados" while nothing was saved, and
// production had 26 accounts with cards and zero subscribers after three months. Now it has its own
// endpoint that answers with what was STORED, and every refusal carries a code the page shows.
import { randomBytes } from 'node:crypto'
import type { H3Event } from 'h3'
import { requireRentalAlertUser } from './rentalAlertAuth'
import { connectDb } from './db'
import { retryUpsertRace } from './upsertRace'
import { BankosUserCardsModel } from '../models/BankosUserCards'
import { sanitizeCardIds } from '../../utils/bankos'
import { readAlertDepartments, sanitizeAlertDepartments } from '../../utils/alertDepartments'

export interface BankosAlertPrefs {
  email: boolean
  push: boolean
  cards: number
  /** Departments the alerts are limited to; empty = all of Uruguay. */
  alertDepartments: string[]
  capabilities: {
    accountEligible: boolean
    email: string | null
    emailAvailable: boolean
    emailVerified: boolean
    pushAvailable: boolean
    pushRegistered: boolean
  }
}

function refuse(code: string, statusCode = 400): never {
  throw createError({ statusCode, statusMessage: code, data: { code } })
}

type StoredPrefs = {
  cards?: string[]
  notify?: boolean
  notifyEmail?: boolean
  notifyPush?: boolean
  alertDepartments?: unknown
} | null

function shape(doc: StoredPrefs, capabilities: BankosAlertPrefs['capabilities']): BankosAlertPrefs {
  return {
    email: Boolean(doc?.notifyEmail),
    // A document from before the channels existed only has `notify`, which meant push.
    push: Boolean(doc?.notifyPush || doc?.notify),
    cards: sanitizeCardIds(doc?.cards).length,
    alertDepartments: sanitizeAlertDepartments(doc?.alertDepartments),
    capabilities,
  }
}

export async function readBankosAlertPrefs(event: H3Event): Promise<BankosAlertPrefs> {
  const { uid, capabilities } = await requireRentalAlertUser(event)
  await connectDb()
  const doc = await BankosUserCardsModel.findOne({ uid }).lean().exec()
  return shape(doc, capabilities)
}

export async function writeBankosAlertPrefs(event: H3Event): Promise<BankosAlertPrefs> {
  const { uid, capabilities } = await requireRentalAlertUser(event)
  const body = (await readBody(event).catch(() => null)) as {
    email?: unknown
    push?: unknown
    alertDepartments?: unknown
  }
  const email = typeof body?.email === 'boolean' ? body.email : undefined
  const push = typeof body?.push === 'boolean' ? body.push : undefined
  const departments = readAlertDepartments(body?.alertDepartments)
  if (departments === null) refuse('invalid_request')
  if (email === undefined && push === undefined && departments === undefined) {
    refuse('invalid_request')
  }

  // Turning a channel OFF is always allowed (even during an outage); turning one ON needs it ready.
  if (email || push) {
    if (!capabilities.accountEligible) refuse('account_required', 403)
  }
  if (email) {
    if (!capabilities.email || !capabilities.emailAvailable) refuse('email_unavailable')
    if (!capabilities.emailVerified) refuse('email_unverified')
  }
  if (push) {
    if (!capabilities.pushAvailable) refuse('push_unavailable')
    if (!capabilities.pushRegistered) refuse('push_not_registered')
  }

  await connectDb()
  const set: Record<string, unknown> = {}
  if (email !== undefined) set.notifyEmail = email
  if (push !== undefined) {
    set.notifyPush = push
    set.notify = push
  }
  if (departments !== undefined) set.alertDepartments = departments
  const current = await BankosUserCardsModel.findOne({ uid }).select({ unsubscribeToken: 1 }).lean()
  if (email && !current?.unsubscribeToken) set.unsubscribeToken = randomBytes(32).toString('hex')

  const doc = await retryUpsertRace(() =>
    BankosUserCardsModel.findOneAndUpdate(
      { uid },
      { $set: set, $setOnInsert: { uid } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    )
      .lean()
      .exec()
  )
  return shape(doc, capabilities)
}
