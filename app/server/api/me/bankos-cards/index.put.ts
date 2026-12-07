// PUT /api/me/bankos-cards — save the logged-in user's Bankos card selection.
// Body: { cards: string[] } (or a bare string[]). Unknown ids are dropped; there are only 16 valid
// cards, so sanitizeCardIds already bounds the size.
import { requireUser } from '../../../utils/auth'
import { connectDb } from '../../../utils/db'
import { BankosUserCardsModel } from '../../../models/BankosUserCards'
import { sanitizeCardIds } from '../../../../utils/bankos'
import { retryUpsertRace } from '../../../utils/upsertRace'

export default defineEventHandler(async event => {
  const { uid } = await requireUser(event)
  const body = await readBody(event)
  const cards = sanitizeCardIds(Array.isArray(body) ? body : body?.cards)
  // Alert opt-ins are NOT written here any more (PUT /api/me/bankos-alerts owns them): a card sync
  // from a tab that loaded before the opt-in would otherwise send `notify: false` and undo it.
  await connectDb()
  const doc = await retryUpsertRace(() =>
    BankosUserCardsModel.findOneAndUpdate(
      { uid },
      { $set: { cards }, $setOnInsert: { uid } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    )
      .lean()
      .exec()
  )
  return {
    uid,
    cards: sanitizeCardIds(doc?.cards),
    notify: Boolean(doc?.notify || doc?.notifyPush || doc?.notifyEmail),
  }
})
