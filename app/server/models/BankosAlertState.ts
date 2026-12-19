// State for the card-discount alerts (push + email) of /descuentos-con-tarjeta-uruguay.
//
// Three kinds of row live here, all keyed by the unique `key`:
//   • 'offers-v2'       — the ledger since 2026-12-19: every tracked benefit of the merged catalog
//                         (Bankos + Tengui) with its last fingerprint and whether it is active
//                         (`entries`, see utils/bankosAlerts.ts, "Offer ledger"). An array of plain
//                         objects, never a map: offer ids may contain dots and would break as
//                         field names. ~200 bytes an entry: ~9k active plus at most 20k inactive
//                         stay near 6 MB, well under Mongo's 16 MB.
//   • 'latest'          — the v1 ledger (every (bank, brand) pair already announced, `pairs`).
//                         No longer read or written; kept untouched on purpose.
//   • 'run:YYYY-MM-DD'  — one claim per day. The Nuxt app runs as pm2 cluster x2, so EVERY
//                         scheduled task fires twice; inserting this row with $setOnInsert lets
//                         exactly one instance win and the other exit (see
//                         memory: nitro tasks double-fire).
import mongoose, { Schema, type Model } from 'mongoose'
import type { AlertLedgerEntry } from '../../utils/bankosAlerts'

export interface BankosAlertStateDoc {
  key: string
  pairs: string[]
  entries?: AlertLedgerEntry[]
  kinguiSeeded?: boolean
  at: Date
}

const BankosAlertStateSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    pairs: { type: [String], default: [] },
    // Mixed, no default: the claim and v1 rows never get the field, and ~9k subdocuments are
    // written as they are instead of being cast one by one.
    entries: { type: Schema.Types.Mixed, default: undefined },
    kinguiSeeded: { type: Boolean, default: undefined },
    at: { type: Date, default: () => new Date() },
  },
  { timestamps: true }
)

export const BankosAlertStateModel: Model<BankosAlertStateDoc> =
  (mongoose.models.BankosAlertState as Model<BankosAlertStateDoc>) ||
  mongoose.model<BankosAlertStateDoc>(
    'BankosAlertState',
    BankosAlertStateSchema,
    'bankosalertstate'
  )
