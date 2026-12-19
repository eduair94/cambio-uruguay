// Mirror of app/server/models/BankBenefitSnapshot.ts, bound to the APP's Mongo (classes/appdb.ts).
// `sync_bank_benefits.ts` upserts the single `key:"latest"` doc: tope y vigencia de los descuentos
// con tarjeta, leídos de la página oficial de cada banco y ya cruzados con las marcas del catálogo
// (bankId → brandId → condiciones). El app sólo busca por brandId.
import { Schema } from "mongoose";
import { appModel } from "../appdb";
import type { BankBenefitsSnapshot } from "../bankbenefits/types";

export interface BankBenefitSnapshotDoc extends BankBenefitsSnapshot {
  key: string; // always "latest" — one row, upserted
}

const BankBenefitSnapshotSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    generatedAt: { type: String, required: true },
    sources: { type: [Schema.Types.Mixed], default: [] },
    terms: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true, minimize: false }
);

export const BankBenefitSnapshotModel = appModel<BankBenefitSnapshotDoc>(
  "BankBenefitSnapshot",
  BankBenefitSnapshotSchema,
  "bankbenefitsnapshots"
);
