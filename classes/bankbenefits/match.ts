// Cruza los beneficios que publica un banco con las marcas de nuestro catálogo. Sólo por nombre
// IGUAL (normalizado) y dentro del mismo banco: «Farmacia X» no hereda las condiciones de
// «Farmacias», ni un programa («Gastronomía Verano») las presta a los comercios que lo integran.
import { normalizeText } from "../bankosbrands/text";
import type { BenefitTerms, CatalogBrand, OfficialBenefit } from "./types";

export interface MatchResult {
  terms: Record<string, BenefitTerms>;
  /** Marcas con dos beneficios vigentes que dicen cosas distintas: no se publica ninguno. */
  ambiguous: number;
}

function termsOf(benefit: OfficialBenefit, checkedAt: string): BenefitTerms {
  return {
    name: benefit.name,
    from: benefit.from,
    until: benefit.until,
    days: benefit.days,
    capText: benefit.cap?.text ?? null,
    capAmount: benefit.cap?.amount ?? null,
    capCurrency: benefit.cap?.currency ?? null,
    capKind: benefit.cap?.kind ?? null,
    capPer: benefit.cap?.per ?? null,
    noCap: benefit.noCap,
    sourceUrl: benefit.sourceUrl,
    checkedAt,
  };
}

/** Lo que la página muestra: si dos beneficios coinciden en esto, da igual cuál se tome. */
function shown(benefit: OfficialBenefit): string {
  return [benefit.until ?? "", benefit.cap?.text ?? "", benefit.noCap ? "1" : "0"].join("|");
}

export function matchBenefits(
  bankId: string,
  official: OfficialBenefit[],
  brands: CatalogBrand[],
  checkedAt: string
): MatchResult {
  const byName = new Map<string, OfficialBenefit[]>();
  for (const benefit of official) {
    if (benefit.bankId !== bankId) continue;
    const key = normalizeText(benefit.name);
    if (!key) continue;
    byName.set(key, [...(byName.get(key) ?? []), benefit]);
  }

  const terms: Record<string, BenefitTerms> = {};
  let ambiguous = 0;
  for (const brand of brands) {
    if (!brand.bankIds.includes(bankId)) continue;
    const hits = byName.get(normalizeText(brand.name));
    if (!hits?.length) continue;
    if (new Set(hits.map(shown)).size > 1) {
      ambiguous++;
      continue;
    }
    const best = hits[0]!;
    // Sin tope ni fecha no hay nada que mostrar: no ocupa lugar en el documento.
    if (!best.cap && !best.noCap && !best.until) continue;
    terms[brand.brandId] = termsOf(best, checkedAt);
  }
  return { terms, ambiguous };
}
