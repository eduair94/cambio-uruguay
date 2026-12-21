// Lectura y escritura de las condiciones oficiales en la base del app. La usan la corrida diaria
// (`sync_bank_benefits.ts`) y la de cada dos horas (`classes/discountsync/`).
import { BankBenefitSnapshotModel } from "../models/BankBenefitSnapshot";
import { BankosSnapshotModel } from "../models/BankosSnapshot";
import { catalogBrands } from "./refresh";
import type { BankBenefitsSnapshot, CatalogBrand } from "./types";

export async function loadBenefitInput(): Promise<{ brands: CatalogBrand[]; previous: BankBenefitsSnapshot | null }> {
  const [bankos, previous] = await Promise.all([
    BankosSnapshotModel.findOne({ key: "latest" }).lean(),
    BankBenefitSnapshotModel.findOne({ key: "latest" }).lean(),
  ]);
  return {
    brands: catalogBrands((bankos as any)?.data),
    previous: previous as BankBenefitsSnapshot | null,
  };
}

export async function storeBankBenefits(snapshot: BankBenefitsSnapshot): Promise<void> {
  await BankBenefitSnapshotModel.updateOne({ key: "latest" }, { $set: { key: "latest", ...snapshot } }, { upsert: true });
}
