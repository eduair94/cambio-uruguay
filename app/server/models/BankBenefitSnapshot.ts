// Reads `bankbenefitsnapshots` — tope y vigencia de los descuentos con tarjeta, que el job del
// backend `currency-bank-benefits` lee de la página oficial de cada banco y upserta en UNA fila
// (classes/models/BankBenefitSnapshot.ts es el escritor, sobre la MISMA base del app).
// `terms` es bankId → brandId → condiciones; se sanea campo por campo en utils/bankosTerms.ts.
import mongoose, { Schema, type Model } from 'mongoose'

export interface BankBenefitSnapshotDoc {
  key: string
  generatedAt: string
  sources: unknown[]
  terms: Record<string, Record<string, unknown>>
}

const BankBenefitSnapshotSchema = new Schema<BankBenefitSnapshotDoc>(
  {
    key: { type: String, required: true, unique: true },
    generatedAt: { type: String, required: true },
    sources: { type: [Schema.Types.Mixed], default: [] },
    terms: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true, minimize: false }
)

export const BankBenefitSnapshotModel: Model<BankBenefitSnapshotDoc> =
  (mongoose.models.BankBenefitSnapshot as Model<BankBenefitSnapshotDoc>) ||
  mongoose.model<BankBenefitSnapshotDoc>(
    'BankBenefitSnapshot',
    BankBenefitSnapshotSchema,
    'bankbenefitsnapshots'
  )
