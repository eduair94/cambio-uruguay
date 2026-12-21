import type { MarkersAndBrandsData } from "../bankos/client";
import { crossKinguiWithBankos } from "./cross";
import {
  applyOfficialVerification,
  type OfficialEvidence,
} from "./official/verify";
import { parseKinguiCatalog } from "./parse";
import type { KinguiCrossResult, KinguiEtags, KinguiSnapshot } from "./types";

export interface KinguiSourceInput {
  compact: unknown;
  workerHtml: string;
  bases: unknown;
  native?: unknown;
  /** Las marcas de versión con que contestaron los dos archivos. */
  etags?: KinguiEtags;
}

function assertHealthy(
  result: KinguiCrossResult,
  bankos: MarkersAndBrandsData,
): void {
  const minimumBrands = Math.min(1000, Object.keys(bankos.brands || {}).length);
  if (result.brands.length < minimumBrands) {
    throw new Error(
      `Corrida Kingui flaca: ${result.brands.length} marcas, mínimo ${minimumBrands}`,
    );
  }
  if (result.stats.totalOffers < Math.min(1000, result.brands.length)) {
    throw new Error("Corrida Kingui flaca: faltan beneficios");
  }
  const detailedBrands = result.brands.filter(
    (brand) =>
      brand.sources.includes("worker") || brand.sources.includes("native"),
  ).length;
  if (detailedBrands < Math.min(500, result.brands.length * 0.2)) {
    throw new Error(
      `Corrida Kingui sin detalle worker/nativo suficiente: ${detailedBrands}/${result.brands.length}`,
    );
  }
  const conditions = result.brands.reduce(
    (total, brand) =>
      total + brand.offers.filter((offer) => offer.conditions.length).length,
    0,
  );
  if (conditions < Math.min(500, detailedBrands * 0.5)) {
    throw new Error(
      `Corrida Kingui sin condiciones suficientes: ${conditions}`,
    );
  }
  if (result.stats.matchedOffers === 0) {
    throw new Error(
      "El cruce Kingui/Bankos quedó vacío; se conserva el snapshot anterior",
    );
  }
}

/**
 * `evidence`: las fichas oficiales que el job ya leyó (sync_kingui.ts). Sin ella el snapshot sale
 * como antes, sin contrastar nada: una corrida sin red hacia los emisores no frena la fuente.
 */
export function buildKinguiSnapshot(
  input: KinguiSourceInput,
  bankos: MarkersAndBrandsData,
  evidence?: OfficialEvidence,
): KinguiSnapshot {
  const compact =
    typeof input.compact === "string"
      ? JSON.parse(input.compact)
      : input.compact;
  const compactRows = Array.isArray((compact as any)?.c)
    ? (compact as any).c.length
    : 0;
  const minimumCompactRows = Math.min(
    1000,
    Object.keys(bankos.brands || {}).length,
  );
  if (compactRows < minimumCompactRows) {
    throw new Error(
      `Corrida Kingui flaca: ${compactRows} marcas compactas, mínimo ${minimumCompactRows}`,
    );
  }
  const catalog = parseKinguiCatalog(input);
  const crossed = crossKinguiWithBankos(catalog, bankos);
  const verified = evidence
    ? applyOfficialVerification(crossed.brands, bankos, evidence)
    : null;
  const data = verified ? { ...crossed, brands: verified.brands } : crossed;
  assertHealthy(data, bankos);
  return {
    key: "latest",
    generatedAt: new Date().toISOString(),
    sourceGeneratedAt: data.generatedAt,
    stats: data.stats,
    ...(verified ? { verification: verified.stats } : {}),
    data,
  };
}
