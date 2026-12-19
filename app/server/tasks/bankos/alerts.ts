// Daily "new discount" alerts for /descuentos-con-tarjeta-uruguay subscribers, by email and push.
//
// Reads the same cached catalog the page uses (live first, backend snapshot as fallback), diffs it
// against the ledger of discounts already announced, and tells ONLY the users who opted in and who
// carry a card of the issuer that moved. Every decision is in utils/bankosAlerts (tested); this
// file is the wiring.
//
// Two safety rules that matter more than the feature:
//   1. FIRST RUN SEEDS, NEVER NOTIFIES. Without this the first execution would treat all ~2.8k
//      discounts as new and blast every subscriber.
//   2. ONE RUN PER DAY, CLUSTER-WIDE. The app is pm2 cluster x2, so this task fires twice; the
//      day claim below ($setOnInsert on a unique key) lets exactly one instance proceed.
//
// Devices come from PushRegistration (the ownership collection the rest of the site's alerts use),
// not from the legacy `User.fcmTokens` array, and the email address from Firebase at send time —
// verified, never stored here.
import { connectDb } from '../../utils/db'
import { getRawCatalog } from '../../utils/bankos'
import { adminAuth } from '../../utils/firebaseAdmin'
import { isMailerConfigured, sendMail } from '../../utils/mailer'
import { sendPushNotification } from '../../utils/push'
import { unregisterPushToken } from '../../utils/pushRegistrations'
import { BankosAlertStateModel } from '../../models/BankosAlertState'
import { BankosUserCardsModel } from '../../models/BankosUserCards'
import { PushRegistrationModel } from '../../models/PushRegistration'
import { BANKOS_BANK_BY_ID, bankIdsForCards } from '../../../utils/bankos'
import {
  BANKOS_ALERT_PAGE,
  bankosAlertEmail,
  currentPairs,
  describeDiscount,
  emailGroups,
  groupByBank,
  newPairs,
  notificationFor,
  trimSeen,
} from '../../../utils/bankosAlerts'

const LEDGER_KEY = 'latest'
const ORIGIN = 'https://cambio-uruguay.com'

export default defineTask({
  meta: {
    name: 'bankos:alerts',
    description: 'Email + push new card discounts to subscribers (Bankos catalog diff)',
  },
  async run() {
    await connectDb()

    // --- 1. Claim the day (pm2 cluster x2 fires this twice) ------------------
    const today = new Date().toISOString().slice(0, 10)
    const claim = await BankosAlertStateModel.updateOne(
      { key: `run:${today}` },
      { $setOnInsert: { key: `run:${today}`, at: new Date(), pairs: [] } },
      { upsert: true }
    )
    if (!claim.upsertedCount) {
      return { result: 'skipped: another instance already ran today' }
    }

    // --- 2. What the catalog says now ---------------------------------------
    // Bankos solo: el libro de abajo sólo conoce pares de Bankos, y con el catálogo de dos fuentes
    // (getDiscountCatalog) avisaría de golpe todo lo que agrega Tengui como «descuento nuevo».
    const { catalog } = await getRawCatalog()
    const bankBrands = (catalog.data?.bankBrands ?? {}) as Record<string, Record<string, unknown>>
    const pairs = currentPairs(bankBrands)
    if (!pairs.length) return { result: 'skipped: empty catalog' }

    const ledger = await BankosAlertStateModel.findOne({ key: LEDGER_KEY }).lean().exec()

    // --- 3. First run seeds the ledger and tells nobody ----------------------
    if (!ledger) {
      await BankosAlertStateModel.updateOne(
        { key: LEDGER_KEY },
        { $set: { key: LEDGER_KEY, pairs: trimSeen(pairs), at: new Date() } },
        { upsert: true }
      )
      return { result: `seeded ${pairs.length} discounts, no notifications sent` }
    }

    const fresh = newPairs(pairs, ledger.pairs ?? [])
    if (!fresh.length) return { result: 'no new discounts' }

    // Record BEFORE sending: a crash mid-send must not re-announce tomorrow.
    await BankosAlertStateModel.updateOne(
      { key: LEDGER_KEY },
      { $set: { pairs: trimSeen([...(ledger.pairs ?? []), ...fresh]), at: new Date() } }
    )

    // --- 4. Who wants to hear about it --------------------------------------
    const news = groupByBank(fresh)
    const brands = catalog.data?.brands ?? {}
    const brandName = (id: string) => brands[id]?.name ?? id
    const bankName = (id: string) => BANKOS_BANK_BY_ID[id]?.name ?? id
    const describe = (bankId: string, brandId: string) =>
      describeDiscount(bankBrands[bankId]?.[brandId])

    const subscribers = await BankosUserCardsModel.find({
      $or: [{ notify: true }, { notifyPush: true }, { notifyEmail: true }],
    })
      .lean()
      .exec()
    const mailer = isMailerConfigured()
    let emailed = 0
    let pushed = 0
    let failed = 0
    for (const sub of subscribers) {
      const userBanks = bankIdsForCards(sub.cards ?? [])

      if ((sub.notifyPush || sub.notify) && notificationFor(news, userBanks, bankName, brandName)) {
        const message = notificationFor(news, userBanks, bankName, brandName)!
        const devices = await PushRegistrationModel.find({ uid: sub.uid })
          .sort({ updatedAt: -1 })
          .limit(8)
          .lean()
        let delivered = false
        for (const device of devices) {
          const result = await sendPushNotification(device.token, message.title, message.body, {
            url: BANKOS_ALERT_PAGE,
            tag: 'bankos-nuevos',
          })
          if (result.status === 'sent') delivered = true
          if (result.status === 'invalid') await unregisterPushToken(sub.uid, device.token)
        }
        if (delivered) pushed++
        else if (devices.length) failed++
      }

      if (sub.notifyEmail && mailer && sub.unsubscribeToken) {
        const groups = emailGroups(news, userBanks, bankName, brandName, describe)
        const mail = bankosAlertEmail(
          groups,
          `${ORIGIN}/api/bankos-alerts/unsubscribe?token=${sub.unsubscribeToken}`,
          ORIGIN
        )
        if (!mail) continue
        try {
          const account = await adminAuth().getUser(sub.uid)
          if (!account.email || !account.emailVerified || account.disabled) continue
          await sendMail({ to: account.email, ...mail })
          emailed++
        } catch (error) {
          failed++
          console.error(
            '[bankos:alerts] email failed:',
            error instanceof Error ? error.message : error
          )
        }
      }
    }

    return {
      result: `${fresh.length} new discounts; ${subscribers.length} subscribers; emailed ${emailed}, pushed ${pushed}, failed ${failed}`,
    }
  },
})
