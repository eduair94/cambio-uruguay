import "./sentry_job";
import "dotenv/config";

import { writeFileSync } from "fs";
import { appDbConfigured } from "./classes/appdb";
import {
  BANKOS_CARDS,
  fetchMarkersAndBrands,
  type MarkersAndBrandsData,
} from "./classes/bankos/client";
import { fetchKinguiSources } from "./classes/kingui/client";
import { crossKinguiWithBankos } from "./classes/kingui/cross";
import { collectOfficialEvidence, type OfficialCache } from "./classes/kingui/official/collect";
import type { OfficialEvidence } from "./classes/kingui/official/verify";
import { parseKinguiCatalog } from "./classes/kingui/parse";
import { buildKinguiSnapshot } from "./classes/kingui/refresh";
import { BankosSnapshotModel } from "./classes/models/BankosSnapshot";
import { KinguiSnapshotModel } from "./classes/models/KinguiSnapshot";

function arg(name: string): string | null {
  const hit = process.argv.find(
    (value) => value === `--${name}` || value.startsWith(`--${name}=`),
  );
  if (!hit) return null;
  return hit.includes("=") ? hit.slice(hit.indexOf("=") + 1) : "";
}

async function bankosForCross(): Promise<MarkersAndBrandsData> {
  try {
    return await fetchMarkersAndBrands(BANKOS_CARDS);
  } catch (error: any) {
    console.warn(
      `[kingui] Bankos en vivo falló (${error?.message || error}); se usa su último snapshot`,
    );
    const snapshot = await BankosSnapshotModel.findOne({
      key: "latest",
    }).lean();
    if (!(snapshot as any)?.data)
      throw new Error(
        "No hay catálogo Bankos en vivo ni snapshot para cruzar Kingui",
      );
    return (snapshot as any).data;
  }
}

async function main(): Promise<void> {
  const dryRun = arg("dry-run") !== null;
  const jsonPath = arg("json");
  if (!dryRun && !appDbConfigured()) {
    console.error(
      "[kingui] APP_MONGO_URI is not set — refusing to write the crossed snapshot in the wrong database.",
    );
    process.exit(1);
  }
  const [sources, bankos] = await Promise.all([
    fetchKinguiSources(),
    bankosForCross(),
  ]);
  // El contraste con las páginas oficiales de los emisores: si la red falla, la corrida sigue sin él
  // (`--no-official` lo apaga a mano). Las reglas, en classes/kingui/official/verify.ts.
  let evidence: OfficialEvidence | undefined;
  let officialCache: OfficialCache | undefined;
  if (arg("no-official") === null) {
    try {
      // Sin la caché de ayer se resuelve todo de nuevo (dentro de los topes): no frena la corrida.
      const previous = appDbConfigured()
        ? await KinguiSnapshotModel.findOne({ key: "latest" }, { officialCache: 1 })
            .lean()
            .catch(() => null)
        : null;
      const crossed = crossKinguiWithBankos(parseKinguiCatalog(sources), bankos);
      const collected = await collectOfficialEvidence(crossed.brands, {
        bankos,
        cache: (previous as any)?.officialCache ?? null,
      });
      evidence = collected.evidence;
      officialCache = collected.cache;
      console.log(`[kingui] páginas oficiales: ${JSON.stringify(collected.report)}`);
    } catch (error: any) {
      console.warn(
        `[kingui] no se pudieron leer las páginas oficiales (${error?.message || error}); se publica sin contrastar`,
      );
    }
  }
  const snapshot = buildKinguiSnapshot(sources, bankos, evidence);
  if (officialCache) snapshot.officialCache = officialCache;
  console.log(`[kingui] ${JSON.stringify(snapshot.stats)}`);
  if (snapshot.verification) {
    const { droppedSamples, scopedSamples, addedSamples, ...counts } = snapshot.verification;
    console.log(`[kingui] contraste oficial: ${JSON.stringify(counts)}`);
    for (const line of droppedSamples) console.log(`[kingui]   fuera del mapa: ${line}`);
    for (const line of scopedSamples) console.log(`[kingui]   un emisor no vale ahí: ${line}`);
    for (const line of addedSamples) console.log(`[kingui]   agregado desde la página oficial: ${line}`);
  }
  if (jsonPath) writeFileSync(jsonPath, JSON.stringify(snapshot));
  if (dryRun) {
    console.log("[kingui] dry-run: no se escribió MongoDB");
    return;
  }
  await KinguiSnapshotModel.updateOne(
    { key: "latest" },
    { $set: snapshot },
    { upsert: true },
  );
  console.log(
    `[kingui] snapshot actualizado; fuente=${snapshot.sourceGeneratedAt || "sin fecha"}`,
  );
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("[kingui] failed:", error?.message || error);
    process.exit(1);
  });
