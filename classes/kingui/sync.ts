// La corrida de Tengui: baja las dos fuentes, cruza con Bankos, contrasta con las páginas oficiales de
// los emisores y arma el snapshot. La usan `currency-kingui` (diaria) y `currency-discounts-refresh`
// (cada dos horas, sólo si algo cambió).
import {
  BANKOS_CARDS,
  fetchMarkersAndBrands,
  type MarkersAndBrandsData,
} from "../bankos/client";
import { BankosSnapshotModel } from "../models/BankosSnapshot";
import { KinguiSnapshotModel } from "../models/KinguiSnapshot";
import { appDbConfigured } from "../appdb";
import { fetchKinguiSources } from "./client";
import { crossKinguiWithBankos } from "./cross";
import { collectOfficialEvidence, type CollectReport, type OfficialCache } from "./official/collect";
import type { OfficialEvidence } from "./official/verify";
import { parseKinguiCatalog } from "./parse";
import { buildKinguiSnapshot } from "./refresh";
import type { KinguiSnapshot } from "./types";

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

export interface KinguiSyncOptions {
  /** `false` publica sin contrastar (`--no-official`). */
  official?: boolean;
  /**
   * Con las páginas oficiales caídas, ¿tirar en vez de publicar sin contraste? La corrida de cada dos
   * horas prefiere conservar lo contrastado; la diaria publica igual, porque es la última del día.
   */
  requireOfficial?: boolean;
  /** El catálogo de Bankos ya leído en esta corrida: evita pedirlo dos veces. */
  bankos?: MarkersAndBrandsData;
}

/** ¿Contestó al menos un emisor? Sin ninguno no hay contraste, aunque nada haya tirado un error. */
export function officialAnswered(report: CollectReport): boolean {
  return report.scotiabank.records > 0 || Object.values(report.pages).some((site) => site.read > 0);
}

export async function buildKinguiSync(options: KinguiSyncOptions = {}): Promise<KinguiSnapshot> {
  const [sources, bankos] = await Promise.all([
    fetchKinguiSources(),
    options.bankos ?? bankosForCross(),
  ]);
  // El contraste con las páginas oficiales de los emisores: si la red falla, la corrida sigue sin él.
  // Las reglas, en classes/kingui/official/verify.ts.
  let evidence: OfficialEvidence | undefined;
  let officialCache: OfficialCache | undefined;
  if (options.official !== false) {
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
      if (options.requireOfficial && !officialAnswered(collected.report)) {
        throw new Error("ningún emisor contestó");
      }
      evidence = collected.evidence;
      officialCache = collected.cache;
      console.log(`[kingui] páginas oficiales: ${JSON.stringify(collected.report)}`);
    } catch (error: any) {
      if (options.requireOfficial) throw error;
      console.warn(
        `[kingui] no se pudieron leer las páginas oficiales (${error?.message || error}); se publica sin contrastar`,
      );
    }
  }
  const snapshot = buildKinguiSnapshot(sources, bankos, evidence);
  snapshot.checkedAt = snapshot.generatedAt;
  if (sources.etags) snapshot.etags = sources.etags;
  if (officialCache) snapshot.officialCache = officialCache;
  console.log(`[kingui] ${JSON.stringify(snapshot.stats)}`);
  if (snapshot.verification) {
    const { droppedSamples, scopedSamples, addedSamples, ...counts } = snapshot.verification;
    console.log(`[kingui] contraste oficial: ${JSON.stringify(counts)}`);
    for (const line of droppedSamples) console.log(`[kingui]   fuera del mapa: ${line}`);
    for (const line of scopedSamples) console.log(`[kingui]   un emisor no vale ahí: ${line}`);
    for (const line of addedSamples) console.log(`[kingui]   agregado desde la página oficial: ${line}`);
  }
  return snapshot;
}

export async function storeKinguiSnapshot(snapshot: KinguiSnapshot): Promise<void> {
  await KinguiSnapshotModel.updateOne({ key: "latest" }, { $set: snapshot }, { upsert: true });
  console.log(`[kingui] snapshot actualizado; fuente=${snapshot.sourceGeneratedAt || "sin fecha"}`);
}
