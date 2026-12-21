// pm2 app `currency-discounts-refresh`, cada dos horas. Mantiene al día los descuentos de
// /descuentos-con-tarjeta-uruguay entre las corridas diarias: Bankos, Tengui y las páginas oficiales
// de los emisores. Mira si algo cambió y rehace sólo eso (classes/discountsync/plan.ts); una lectura
// fallida conserva lo publicado.
//
//   --dry-run   mira las fuentes y dice qué haría; no escribe ni lee las páginas de los emisores
import "./sentry_job";
import "dotenv/config";

import { appDbConfigured } from "./classes/appdb";
import { buildBankBenefits } from "./classes/bankbenefits/refresh";
import { loadBenefitInput, storeBankBenefits } from "./classes/bankbenefits/store";
import { buildSnapshot } from "./classes/bankos/refresh";
import { contentHash, storeBankosSnapshot } from "./classes/bankos/store";
import { refreshDiscounts, refreshFailed, type RefreshDeps } from "./classes/discountsync/run";
import { kinguiChanged } from "./classes/kingui/client";
import { buildKinguiSync, storeKinguiSnapshot } from "./classes/kingui/sync";
import { BankBenefitSnapshotModel } from "./classes/models/BankBenefitSnapshot";
import { BankosSnapshotModel } from "./classes/models/BankosSnapshot";
import { KinguiSnapshotModel } from "./classes/models/KinguiSnapshot";

const LATEST = { key: "latest" } as const;

const log = (line: string) => console.log(`[discounts] ${line}`);

/** Los campos chicos del documento: el resto pesa varios MB y acá no se usa. */
async function fieldsOf(model: any, fields: Record<string, 1>): Promise<any> {
  return model.findOne(LATEST, fields).lean();
}

const deps: RefreshDeps = {
  readBankos: buildSnapshot,
  storeBankos: storeBankosSnapshot,
  bankosChangedAt: async () => (await fieldsOf(BankosSnapshotModel, { changedAt: 1 }))?.changedAt ?? null,
  crossGeneratedAt: async () => (await fieldsOf(KinguiSnapshotModel, { generatedAt: 1 }))?.generatedAt ?? null,
  tenguiChanged: async () => kinguiChanged((await fieldsOf(KinguiSnapshotModel, { etags: 1 }))?.etags),
  refreshCross: async (bankos) => {
    await storeKinguiSnapshot(await buildKinguiSync({ requireOfficial: true, bankos: bankos?.data }));
  },
  touchCross: async (now) => {
    await KinguiSnapshotModel.updateOne(LATEST, { $set: { checkedAt: now.toISOString() } });
  },
  benefitsCheckedAt: async () =>
    ((await fieldsOf(BankBenefitSnapshotModel, { sources: 1 }))?.sources ?? []).map((source: any) => String(source.checkedAt)),
  refreshBenefits: async (now) => {
    const { brands, previous } = await loadBenefitInput();
    if (!brands.length) throw new Error("el catálogo de Bankos no tiene marcas");
    const { snapshot, allFailed } = await buildBankBenefits({ brands, previous, now });
    if (allFailed) throw new Error(snapshot.sources.map((source) => source.note).join(" · ") || "ningún banco contestó");
    await storeBankBenefits(snapshot);
  },
  log,
  now: () => new Date(),
};

/** Las mismas preguntas, sin escribir nada. */
const readOnly: Partial<RefreshDeps> = {
  storeBankos: async (snapshot, now) => {
    const stored = await fieldsOf(BankosSnapshotModel, { contentHash: 1, changedAt: 1 });
    const changed = stored?.contentHash !== contentHash(snapshot.data);
    return { changed, changedAt: changed ? now : stored.changedAt };
  },
  refreshCross: async () => log("(simulación) acá se leerían las páginas de los emisores"),
  touchCross: async () => {},
  refreshBenefits: async () => log("(simulación) acá se releerían topes y vigencias"),
};

async function main(): Promise<void> {
  if (!appDbConfigured()) {
    console.error("[discounts] APP_MONGO_URI is not set — refusing to run (the page reads the app's database).");
    process.exit(1);
  }
  const summary = await refreshDiscounts(process.argv.includes("--dry-run") ? { ...deps, ...readOnly } : deps);
  log(JSON.stringify(summary));
  process.exit(refreshFailed(summary) ? 1 : 0);
}

main().catch((error) => {
  console.error("[discounts] failed:", error?.message || error);
  process.exit(1);
});
