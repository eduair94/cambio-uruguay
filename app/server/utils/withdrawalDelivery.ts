// The two emails of a «Botón de arrepentimiento» request: the buyer's receipt and the owner's notice.
// The request is already stored when this runs (server/api/arrepentimiento.post.ts). What does not go
// out is tried again by server/tasks/withdrawal/notices.ts, so a mail failure loses nothing.
import { createHash, randomBytes } from 'node:crypto'
import {
  WithdrawalCopyQuotaModel,
  WithdrawalRequestModel,
  type WithdrawalRequestDoc,
} from '../models/WithdrawalRequest'
import { withdrawalCopyEmail, withdrawalNoticeEmail } from '../../utils/transactionalEmails'
import { carContactRateOk } from './carContacts'
import { isMailerConfigured, sendMail } from './mailer'
import { escapeTelegramMarkdown, sendTelegram } from './telegram'
import { retryUpsertRace } from './upsertRace'

const DAY_MS = 86_400_000

export const WITHDRAWAL_LIMITS = Object.freeze({
  /** Receipts to one address in a UTC day. Anybody can type the address of someone else. */
  copiesPerAddress: 3,
  /** Receipts in a UTC day, to everybody: the ceiling of an attack. */
  copiesPerDay: 200,
  /** After this long the receipt is not tried again. */
  copyWindowMs: DAY_MS,
  /** After this long the owner's notice is not tried again. */
  noticeWindowMs: 30 * DAY_MS,
  noticesPerHour: 30,
  retryMs: 30 * 60_000,
})

export type StoredWithdrawal = Pick<
  WithdrawalRequestDoc,
  | '_id'
  | 'reference'
  | 'email'
  | 'payment'
  | 'comment'
  | 'locale'
  | 'copySentAt'
  | 'noticeSentAt'
  | 'tries'
  | 'createdAt'
>

/** No 0, O, 1 or I: people read it out loud. 32 letters, so a byte falls evenly on them. */
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'

export function withdrawalReference(now: Date = new Date()): string {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Montevideo' }).format(now)
  const code = [...randomBytes(6)].map(byte => ALPHABET[byte % ALPHABET.length]).join('')
  return `BA-${day.replaceAll('-', '')}-${code}`
}

const siteUrl = () =>
  String(useRuntimeConfig().public?.siteUrl || 'https://cambio-uruguay.com').replace(/\/+$/, '')

/** A mail server's error can carry the address: only its code goes to the log. */
const failed = (what: string, row: StoredWithdrawal, error: unknown) =>
  console.error(
    `[withdrawal] ${what} not sent`,
    row.reference,
    (error as { code?: string })?.code ?? 'unknown'
  )

/** Written as soon as the email leaves, so a restart does not send it again. */
async function markSent(row: StoredWithdrawal, field: 'copySentAt' | 'noticeSentAt', now: Date) {
  try {
    await WithdrawalRequestModel.updateOne({ _id: row._id }, { $set: { [field]: now } })
  } catch (error) {
    failed(field, row, error)
  }
}

/**
 * Takes one of the day's receipts before sending it: counting the ones already sent lets requests
 * that arrive together go over the limit. `null`: none left. Otherwise, the way to give it back.
 */
async function reserveCopy(email: string, now: Date): Promise<(() => Promise<void>) | null> {
  const day = now.toISOString().slice(0, 10)
  const address = createHash('sha256').update(email).digest('hex')
  const limits: [string, number][] = [
    [`${day}:${address}`, WITHDRAWAL_LIMITS.copiesPerAddress],
    [`${day}:all`, WITHDRAWAL_LIMITS.copiesPerDay],
  ]
  const taken: string[] = []
  const release = async () => {
    await WithdrawalCopyQuotaModel.updateMany({ _id: { $in: taken } }, { $inc: { attempts: -1 } })
  }
  try {
    for (const [_id, limit] of limits) {
      const quota = await retryUpsertRace(() =>
        WithdrawalCopyQuotaModel.findOneAndUpdate(
          { _id },
          {
            $inc: { attempts: 1 },
            $setOnInsert: { expiresAt: new Date(now.getTime() + 2 * DAY_MS) },
          },
          { upsert: true, returnDocument: 'after' }
        ).lean()
      )
      taken.push(_id)
      if (!quota || quota.attempts > limit) {
        await release()
        return null
      }
    }
  } catch (error) {
    await release()
    throw error
  }
  return release
}

async function sendCopy(row: StoredWithdrawal, now: Date): Promise<boolean> {
  if (row.copySentAt) return true
  if (!isMailerConfigured()) return false
  if (now.getTime() - row.createdAt.getTime() > WITHDRAWAL_LIMITS.copyWindowMs) return false
  try {
    const release = await reserveCopy(row.email, now)
    if (!release) return false
    try {
      await sendMail({ to: row.email, ...withdrawalCopyEmail(row, siteUrl()) })
    } catch (error) {
      await release()
      throw error
    }
  } catch (error) {
    failed('receipt', row, error)
    return false
  }
  await markSent(row, 'copySentAt', now)
  return true
}

const notices = new Map<string, { count: number; resetAt: number }>()

async function sendNotice(row: StoredWithdrawal, now: Date): Promise<boolean> {
  if (row.noticeSentAt) return true
  if (!carContactRateOk(notices, 'owner', WITHDRAWAL_LIMITS.noticesPerHour, 3_600_000)) return false
  const config = useRuntimeConfig()
  const to = String((config.feedback as { to?: string } | undefined)?.to || '')
  let mailed = false
  if (to && isMailerConfigured()) {
    try {
      await sendMail({ to, replyTo: row.email, ...withdrawalNoticeEmail(row) })
      mailed = true
    } catch (error) {
      failed('notice', row, error)
    }
  }
  if (mailed) await markSent(row, 'noticeSentAt', now)
  const chatId = String(
    (config.telegram as { adminChatId?: string } | undefined)?.adminChatId || ''
  )
  // Once with the bad news, once when the email leaves: not at every try.
  if (chatId && (mailed || row.tries === 0))
    await sendTelegram(
      chatId,
      escapeTelegramMarkdown(
        `Botón de arrepentimiento: pedido ${row.reference}. ${
          mailed
            ? 'Los datos están en el correo.'
            : 'El correo no salió: el pedido está guardado en la base (withdrawalrequests).'
        }`
      )
    )
  return mailed
}

/**
 * Sends what is still to be sent. `copy` says whether the buyer's receipt left, and does not wait for
 * the owner's notice. `done` ends when the next try is written down.
 */
export function deliverWithdrawal(
  row: StoredWithdrawal,
  now: Date = new Date()
): { copy: Promise<boolean>; done: Promise<void> } {
  const copy = sendCopy(row, now)
  return { copy, done: planNextTry(row, copy, sendNotice(row, now), now) }
}

async function planNextTry(
  row: StoredWithdrawal,
  copy: Promise<boolean>,
  notice: Promise<boolean>,
  now: Date
): Promise<void> {
  const [copySent, noticeSent] = await Promise.all([copy, notice])
  const nextTry = new Date(now.getTime() + WITHDRAWAL_LIMITS.retryMs)
  const age = nextTry.getTime() - row.createdAt.getTime()
  const pending =
    (!copySent && age <= WITHDRAWAL_LIMITS.copyWindowMs) ||
    (!noticeSent && age <= WITHDRAWAL_LIMITS.noticeWindowMs)
  await WithdrawalRequestModel.updateOne(
    { _id: row._id },
    {
      $set: { nextTryAt: pending ? nextTry : null },
      $inc: { tries: 1 },
    }
  )
}

/**
 * Tries again what did not go out. The app runs in two workers and both fire the task: moving
 * `nextTryAt` is the claim, so only one of them sends.
 */
export async function retryWithdrawals(now: Date = new Date()): Promise<number> {
  const due = await WithdrawalRequestModel.find({ nextTryAt: { $lte: now } })
    .select('+email')
    .sort({ nextTryAt: 1 })
    .limit(50)
    .lean<WithdrawalRequestDoc[]>()
  let tried = 0
  for (const row of due) {
    const claimed = await WithdrawalRequestModel.updateOne(
      { _id: row._id, nextTryAt: row.nextTryAt },
      { $set: { nextTryAt: new Date(now.getTime() + WITHDRAWAL_LIMITS.retryMs) } }
    )
    if (claimed.modifiedCount !== 1) continue
    await deliverWithdrawal(row, now).done
    tried++
  }
  return tried
}
