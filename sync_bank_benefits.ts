// pm2 app `currency-bank-benefits` (daily). Tope y vigencia de los descuentos con tarjeta de
// /descuentos-con-tarjeta-uruguay, leídos de la página OFICIAL de beneficios de cada banco
// (classes/bankbenefits/). Bankos trae el porcentaje y los días; ninguno de sus textos dice el tope
// ni hasta cuándo rige.
//
// La lista de marcas sale del snapshot que ya escribe `currency-bankos` (APP DB `bankossnapshots`):
// ninguna llamada a Bankos. Escribe UN documento en APP DB `bankbenefitsnapshots`, ya cruzado por
// marca. Una fuente caída o flaca conserva lo anterior con su fecha vieja; si ninguna contesta, no
// escribe y sale con 1.
//
//   --dry-run               lee y cruza, imprime el resumen y una muestra, no escribe
//   --brands-json=<archivo> (sólo con --dry-run) las marcas de un JSON de /api/bankos/brands en vez
//                           de la base: para probar el cruce sin conexión a la APP DB
import "./sentry_job";
import "dotenv/config";
import fs from "fs";

import { appDbConfigured } from "./classes/appdb";
import { buildBankBenefits, catalogBrands } from "./classes/bankbenefits/refresh";
import type { BankBenefitsSnapshot, CatalogBrand } from "./classes/bankbenefits/types";
import { BankBenefitSnapshotModel } from "./classes/models/BankBenefitSnapshot";
import { BankosSnapshotModel } from "./classes/models/BankosSnapshot";

function arg(name: string): string | null {
  const hit = process.argv.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
  if (!hit) return null;
  return hit.includes("=") ? hit.slice(hit.indexOf("=") + 1) : "";
}

/** Las marcas de un JSON con la forma de `/api/bankos/brands` (`brands[].offers[].bankId`). */
function brandsFromFile(file: string): CatalogBrand[] {
  const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
  return (parsed?.brands ?? []).map((brand: any) => ({
    brandId: String(brand.brandId),
    name: String(brand.name || ""),
    bankIds: (brand.offers ?? []).map((offer: any) => String(offer.bankId)),
  }));
}

async function main(): Promise<void> {
  const dryRun = arg("dry-run") !== null;
  const brandsFile = dryRun ? arg("brands-json") : null;
  if (!brandsFile && !appDbConfigured()) {
    console.error("[bank-benefits] APP_MONGO_URI is not set — refusing to run (the page reads the app's database).");
    process.exit(1);
  }

  let brands: CatalogBrand[];
  let previous: BankBenefitsSnapshot | null = null;
  if (brandsFile) {
    brands = brandsFromFile(brandsFile);
  } else {
    const snapshot = await BankosSnapshotModel.findOne({ key: "latest" }).lean();
    brands = catalogBrands((snapshot as any)?.data);
    previous = (await BankBenefitSnapshotModel.findOne({ key: "latest" }).lean()) as BankBenefitsSnapshot | null;
  }
  if (!brands.length) {
    console.error("[bank-benefits] the Bankos snapshot has no brands — run currency-bankos first.");
    process.exit(1);
  }

  const { snapshot, allFailed } = await buildBankBenefits({ brands, previous, now: new Date() });
  for (const report of snapshot.sources) {
    console.log(
      `[bank-benefits] ${report.bankId}: ${report.ok ? "ok" : "CONSERVADO"} · vigentes=${report.live} · marcas=${report.matched}` +
        ` · ambiguas=${report.ambiguous}${report.note ? ` · ${report.note}` : ""}`
    );
  }

  if (dryRun) {
    for (const [bankId, byBrand] of Object.entries(snapshot.terms)) {
      const rows = Object.entries(byBrand);
      const withCap = rows.filter(([, terms]) => terms.capText).length;
      const withUntil = rows.filter(([, terms]) => terms.until).length;
      console.log(`[bank-benefits] ${bankId}: ${rows.length} marcas · con tope ${withCap} · con fecha de fin ${withUntil}`);
      for (const [brandId, terms] of rows.slice(0, 8)) {
        console.log(`  ${brandId} (${terms.name}): ${terms.capText ?? (terms.noCap ? "sin tope" : "—")} · hasta ${terms.until ?? "sin fecha"}`);
      }
    }
    process.exit(allFailed ? 1 : 0);
  }

  if (allFailed) {
    console.error("[bank-benefits] ninguna fuente contestó bien — se conserva el documento anterior.");
    process.exit(1);
  }
  await BankBenefitSnapshotModel.updateOne({ key: "latest" }, { $set: { key: "latest", ...snapshot } }, { upsert: true });
  console.log("[bank-benefits] snapshot stored");
  // Una fuente caída con otra en pie no pisa nada, pero tiene que verse: sale con 1.
  process.exit(snapshot.sources.some((report) => !report.ok) ? 1 : 0);
}

main().catch((error) => {
  console.error("[bank-benefits] failed:", error?.message || error);
  process.exit(1);
});
