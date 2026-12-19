// PUT /api/me/bankos-cards — save the logged-in user's Bankos card selection.
// Body: { cards: string[], products?: { [cardId]: productId } } (or a bare string[]). Unknown ids
// are dropped; there are only 16 valid cards and a fixed product list, so the sanitizers already
// bound the size. A body without `products` (an older tab) leaves the saved ones untouched.
import { requireUser } from '../../../utils/auth'
import { connectDb } from '../../../utils/db'
import { BankosUserCardsModel } from '../../../models/BankosUserCards'
import { sanitizeCardIds } from '../../../../utils/bankos'
import { sanitizeCardProducts } from '../../../../utils/bankosBenefit'
import { retryUpsertRace } from '../../../utils/upsertRace'

export default defineEventHandler(async event => {
  const { uid } = await requireUser(event)
  const body = await readBody(event)
  const cards = sanitizeCardIds(Array.isArray(body) ? body : body?.cards)
  const sentProducts = !Array.isArray(body) && body?.products && typeof body.products === 'object'
  const set: Record<string, unknown> = { cards }
  if (sentProducts) set.products = sanitizeCardProducts(body.products)
  // Alert opt-ins are NOT written here any more (PUT /api/me/bankos-alerts owns them): a card sync
  // from a tab that loaded before the opt-in would otherwise send `notify: false` and undo it.
  await connectDb()
  const doc = await retryUpsertRace(() =>
    BankosUserCardsModel.findOneAndUpdate(
      { uid },
      { $set: set, $setOnInsert: { uid } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    )
      .lean()
      .exec()
  )
  return {
    uid,
    cards: sanitizeCardIds(doc?.cards),
    products: sanitizeCardProducts(doc?.products),
    notify: Boolean(doc?.notify || doc?.notifyPush || doc?.notifyEmail),
  }
})
