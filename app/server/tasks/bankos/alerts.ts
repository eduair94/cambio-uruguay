// Daily card-discount alerts for /descuentos-con-tarjeta-uruguay subscribers, by email and push.
//
// Reads the MERGED catalog the page uses (Bankos + Tengui, getDiscountCatalog), turns it into one
// tracked id per benefit with a fingerprint, diffs that against the offer ledger and tells ONLY the
// users who opted in, who carry a card of the kind that moved, and whose departments it touches.
// "Nuevo", "cambió" and "volvió" are announced; a benefit that leaves goes inactive in silence.
// Every decision is in utils/bankosAlerts (tested); this file is the wiring.
// The rules, with why: docs/app/DESCUENTOS_FUENTES.md, «Alertas».
//
// Safety rules that matter more than the feature:
//   1. A FIRST RUN SEEDS, NEVER NOTIFIES. The offer ledger ('offers-v2') started empty on
//      2026-12-19: its first run writes the whole active set and tells nobody. The v1 ledger
//      ('latest', bank+brand pairs) is left as it was.
//   2. ONE RUN PER DAY, CLUSTER-WIDE. The app is pm2 cluster x2, so this task fires twice; the
//      day claim below ($setOnInsert on a unique key) lets exactly one instance proceed.
//   3. A SOURCE OUTAGE IS NOT NEWS. Without Bankos the run is skipped; without Tengui the pairs the
//      ledger tracks under Tengui are left untouched; a run far thinner than the ledger is skipped.
//   4. THE LEDGER IS WRITTEN BEFORE SENDING: a crash mid-send must not re-announce tomorrow.
//
// Devices come from PushRegistration (the ownership collection the rest of the site's alerts use),
// not from the legacy `User.fcmTokens` array, and the email address from Firebase at send time —
// verified, never stored here.
import { connectDb } from '../../utils/db'
import { getDiscountCatalog, montevideoToday } from '../../utils/bankos'
import { adminAuth } from '../../utils/firebaseAdmin'
import { isMailerConfigured, sendMail } from '../../utils/mailer'
import { sendPushNotification } from '../../utils/push'
import { unregisterPushToken } from '../../utils/pushRegistrations'
import { BankosAlertStateModel } from '../../models/BankosAlertState'
import { BankosUserCardsModel } from '../../models/BankosUserCards'
import { PushRegistrationModel } from '../../models/PushRegistration'
import { BANKOS_BANK_BY_ID, bankIdsForCards } from '../../../utils/bankos'
import { guestRecipient, isGuestBankosUid } from '../../utils/bankosGuestAlerts'
import {
  BANKOS_ALERT_PAGE,
  bankosAlertEmail,
  bankosPairCount,
  describeDiscount,
  diffAlertLedger,
  emailGroups,
  kinguiPresent,
  newsForSubscriber,
  notificationFor,
  readLedger,
  trackedOffers,
} from '../../../utils/bankosAlerts'

const LEDGER_ID = 'offers-v2'
const ORIGIN = 'https://cambio-uruguay.com'

/**
 * Where a subscriber's email goes. A guest (uid `email:<hash>`, confirmed by the
 * double opt-in of /api/bankos-alerts/subscribe) carries its address on the row;
 * an account is asked to Firebase and only a verified, active address counts.
 */
async function recipientFor(sub: {
  uid: string
  guestEmail?: string | null
}): Promise<string | null> {
  if (isGuestBankosUid(sub.uid)) return guestRecipient(sub)
  const account = await adminAuth().getUser(sub.uid)
  if (!account.email || !account.emailVerified || account.disabled) return null
  return account.email
}

export default defineTask({
  meta: {
    name: 'bankos:alerts',
    description: 'Email + push new, changed and returning card discounts to subscribers',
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
    const { catalog, sources } = await getDiscountCatalog()
    const data = catalog.data
    if (sources.bankos.state === 'down' || !bankosPairCount(data)) {
      return { result: 'skipped: Bankos unavailable or empty, nothing written' }
    }
    const withKingui = kinguiPresent(sources.kingui.state, data)
    const current = trackedOffers(data)
    // The ledger's days (when an id was last active) follow Montevideo, like offer validity.
    const day = montevideoToday()

    const stored = await BankosAlertStateModel.findOne({ key: LEDGER_ID }).lean().exec()
    const diff = diffAlertLedger(current, readLedger(stored), {
      today: day,
      kinguiPresent: withKingui,
    })
    const save = (ledger: { entries: unknown[]; kinguiSeeded: boolean }) =>
      BankosAlertStateModel.updateOne(
        { key: LEDGER_ID },
        {
          $set: {
            key: LEDGER_ID,
            entries: ledger.entries,
            kinguiSeeded: ledger.kinguiSeeded,
            at: new Date(),
          },
        },
        { upsert: true }
      )

    // --- 3. First run seeds the ledger and tells nobody ----------------------
    if (diff.status === 'seeded') {
      await save(diff.ledger)
      return {
        result: `seeded ${diff.tracked} discounts (Tengui ${withKingui ? 'in' : 'out'}), no notifications sent`,
      }
    }
    if (diff.status === 'thin') {
      return {
        result: `skipped: thin run, ${diff.current} active discounts against ${diff.previous} in the ledger; nothing written`,
      }
    }

    // Record BEFORE sending: a crash mid-send must not re-announce tomorrow.
    await save(diff.ledger)
    const summary = `${diff.moves.length} moved, ${diff.inactivated} gone quiet, ${diff.reseeded} pairs re-seeded, ${diff.held} held (Tengui ${withKingui ? 'in' : 'out'})`
    if (!diff.moves.length) return { result: `no new discounts; ${summary}` }

    // --- 4. Who wants to hear about it --------------------------------------
    const brands = data.brands ?? {}
    const brandName = (id: string) => brands[id]?.name ?? id
    const bankName = (id: string) => BANKOS_BANK_BY_ID[id]?.name ?? id
    const describe = (bankId: string, brandId: string) =>
      describeDiscount(data.bankBrands?.[bankId]?.[brandId])

    const subscribers = await BankosUserCardsModel.find({
      $or: [{ notify: true }, { notifyPush: true }, { notifyEmail: true }],
    })
      // Guests have no Firebase account: their address lives on the row.
      .select('+guestEmail')
      .lean()
      .exec()
    const mailer = isMailerConfigured()
    let emailed = 0
    let pushed = 0
    let failed = 0
    for (const sub of subscribers) {
      const userBanks = bankIdsForCards(sub.cards ?? [])
      // Card kind, departments and one line per bank+brand are decided here, per subscriber.
      const news = newsForSubscriber(diff.moves, sub)
      if (!news.length) continue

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
          const to = await recipientFor(sub)
          if (!to) continue
          await sendMail({ to, ...mail })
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
      result: `${summary}; ${subscribers.length} subscribers; emailed ${emailed}, pushed ${pushed}, failed ${failed}`,
    }
  },
})
