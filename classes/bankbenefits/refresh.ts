// Arma la foto de condiciones oficiales: corre cada lector, cruza con el catálogo y decide qué se
// guarda. Una fuente caída, flaca o que perdió de golpe la mitad de sus cruces CONSERVA lo que
// había, con su fecha vieja (la página deja de mostrarlo sola cuando esa fecha envejece).
import type { MarkersAndBrandsData } from "../bankos/client";
import { matchBenefits } from "./match";
import { scotiabankSource } from "./scotiabank";
import type { BankBenefitsSnapshot, BenefitSource, CatalogBrand, SourceReport } from "./types";

/** Los bancos con lector. Sumar uno es agregarlo acá: ver docs/app/DESCUENTOS_TOPE_VIGENCIA.md. */
export const BENEFIT_SOURCES: BenefitSource[] = [scotiabankSource];

/** Una corrida que cruza menos de esta fracción de lo guardado no lo pisa. */
export const MIN_KEEP_RATIO = 0.6;

/** Las marcas del snapshot de Bankos con los bancos que les dan descuento. */
export function catalogBrands(data: Partial<MarkersAndBrandsData> | null | undefined): CatalogBrand[] {
  const banksOf = new Map<string, string[]>();
  for (const [bankId, brands] of Object.entries(data?.bankBrands ?? {})) {
    for (const brandId of Object.keys(brands ?? {})) banksOf.set(brandId, [...(banksOf.get(brandId) ?? []), bankId]);
  }
  const out: CatalogBrand[] = [];
  for (const [brandId, brand] of Object.entries(data?.brands ?? {})) {
    const name = String(brand?.name || "").trim();
    const bankIds = banksOf.get(brandId) ?? [];
    if (name && bankIds.length) out.push({ brandId, name, bankIds });
  }
  return out;
}

/** El día de hoy en Uruguay (UTC−3, sin horario de verano), como AAAA-MM-DD. */
export function uruguayDay(now: Date): string {
  return new Date(now.getTime() - 3 * 3_600_000).toISOString().slice(0, 10);
}

export interface BuildInput {
  brands: CatalogBrand[];
  previous: BankBenefitsSnapshot | null;
  now: Date;
  sources?: BenefitSource[];
}

export interface BuildResult {
  snapshot: BankBenefitsSnapshot;
  /** Ninguna fuente contestó bien: no hay nada nuevo que escribir. */
  allFailed: boolean;
}

export async function buildBankBenefits(input: BuildInput): Promise<BuildResult> {
  const sources = input.sources ?? BENEFIT_SOURCES;
  const checkedAt = input.now.toISOString();
  const today = uruguayDay(input.now);
  const terms: BankBenefitsSnapshot["terms"] = {};
  const reports: SourceReport[] = [];
  let okCount = 0;

  for (const source of sources) {
    const before = input.previous?.terms?.[source.bankId] ?? {};
    const beforeReport = input.previous?.sources?.find((report) => report.bankId === source.bankId);
    const keep = (note: string, live = 0) => {
      if (Object.keys(before).length) terms[source.bankId] = before;
      reports.push({
        bankId: source.bankId,
        url: source.url,
        ok: false,
        live,
        matched: Object.keys(before).length,
        ambiguous: beforeReport?.ambiguous ?? 0,
        // La fecha de la última lectura BUENA: lo conservado no se rejuvenece.
        checkedAt: beforeReport?.checkedAt ?? checkedAt,
        note,
      });
    };

    let official;
    try {
      official = await source.load(today);
    } catch (error: any) {
      keep(`no se pudo leer: ${String(error?.message || error).slice(0, 200)}`);
      continue;
    }
    if (official.length < source.minLive) {
      keep(`página flaca: ${official.length} beneficios vigentes (mínimo ${source.minLive})`, official.length);
      continue;
    }
    const matched = matchBenefits(source.bankId, official, input.brands, checkedAt);
    const count = Object.keys(matched.terms).length;
    const had = Object.keys(before).length;
    if (had >= 20 && count < had * MIN_KEEP_RATIO) {
      keep(`cruzó ${count} marcas contra ${had} guardadas: se conserva lo anterior`, official.length);
      continue;
    }
    terms[source.bankId] = matched.terms;
    reports.push({
      bankId: source.bankId,
      url: source.url,
      ok: true,
      live: official.length,
      matched: count,
      ambiguous: matched.ambiguous,
      checkedAt,
      note: null,
    });
    okCount++;
  }

  return { snapshot: { generatedAt: checkedAt, sources: reports, terms }, allFailed: okCount === 0 };
}
