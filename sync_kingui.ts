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
import { collectOfficialEvidence } from "./classes/kingui/official/collect";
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
  // El contraste con las fichas oficiales: si la red falla, la corrida sigue sin él (`--no-official`
  // lo apaga a mano). Las reglas, en classes/kingui/official/verify.ts.
  let evidence: OfficialEvidence | undefined;
  if (arg("no-official") === null) {
    try {
      evidence = await collectOfficialEvidence(parseKinguiCatalog(sources).brands);
    } catch (error: any) {
      console.warn(
        `[kingui] no se pudieron leer las fichas oficiales (${error?.message || error}); se publica sin contrastar`,
      );
    }
  }
  const snapshot = buildKinguiSnapshot(sources, bankos, evidence);
  console.log(`[kingui] ${JSON.stringify(snapshot.stats)}`);
  if (snapshot.verification) {
    const { droppedSamples, sharedSamples, ...counts } = snapshot.verification;
    console.log(`[kingui] fichas oficiales: ${JSON.stringify(counts)}`);
    for (const line of droppedSamples) console.log(`[kingui]   fuera del mapa: ${line}`);
    for (const line of sharedSamples) console.log(`[kingui]   contradicho, queda por otro emisor: ${line}`);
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
