// The form of /boton-de-arrepentimiento: a buyer asks to undo a purchase made on this site.
//
// The request is stored first and the emails go after: a mail failure never loses it, and the buyer
// gets the reference either way. The answer never says whether the address has a purchase; nothing here
// looks for one. No refund, cancellation or change of plan happens either: the owner does it by hand.
import { WithdrawalRequestModel } from '../models/WithdrawalRequest'
import { anonymousPost } from '../utils/anonymousPost'
import { connectDb } from '../utils/db'
import { isDuplicateKeyError } from '../utils/upsertRace'
import {
  WITHDRAWAL_LIMITS,
  deliverWithdrawal,
  withdrawalReference,
  type StoredWithdrawal,
} from '../utils/withdrawalDelivery'
import {
  withdrawalRequestOf,
  type WithdrawalReceipt,
  type WithdrawalRequest,
} from '../../utils/withdrawal'

const door = anonymousPost()

/** How long the buyer waits for the mail server before seeing the reference. */
const MAIL_WAIT_MS = 8000

export default defineEventHandler(
  async (event): Promise<{ ok: true } & Partial<WithdrawalReceipt>> => {
    const sent = await door(event)
    if (!sent) return { ok: true }
    const result = withdrawalRequestOf(sent.body)
    if ('error' in result)
      throw createError({ statusCode: 400, statusMessage: `invalid:${result.error}` })
    const locale = /^[a-z]{2}$/.test(String(sent.body.locale)) ? String(sent.body.locale) : 'es'

    await connectDb()
    await sent.spend()
    const row = await store(result.request, locale)

    const { copy, done } = deliverWithdrawal(row)
    done.catch(error =>
      console.error('[withdrawal] delivery failed', row.reference, (error as Error)?.name)
    )
    let timer: ReturnType<typeof setTimeout> | undefined
    const tooLong = new Promise<boolean>(resolve => {
      timer = setTimeout(() => resolve(false), MAIL_WAIT_MS)
    })
    const copySent = await Promise.race([copy, tooLong])
    clearTimeout(timer)
    return {
      ok: true,
      reference: row.reference,
      receivedAt: row.createdAt.toISOString(),
      copySent,
    }
  }
)

async function store(request: WithdrawalRequest, locale: string): Promise<StoredWithdrawal> {
  // The first try is this request's own. If the process dies in the middle, the task takes over.
  const nextTryAt = new Date(Date.now() + WITHDRAWAL_LIMITS.retryMs)
  for (let attempt = 0; ; attempt++) {
    try {
      return await WithdrawalRequestModel.create({
        ...request,
        locale,
        reference: withdrawalReference(),
        nextTryAt,
      })
    } catch (error) {
      // Two equal references on the same day: draw another.
      if (!isDuplicateKeyError(error) || attempt >= 3) throw error
    }
  }
}
