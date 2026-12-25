// Los avisos detrás de cada mediana: «Pide 55 % menos que la mediana de AMD Ryzen 5 5600X usada (6
// avisos)» y cuáles son esos seis (pedido del dueño, 24/12/2026). Se guarda la muestra EXACTA con la
// que se calculó el número, no una búsqueda parecida: la ventana de precios usados es de 30 días y la
// del catálogo es más corta, así que varios de esos avisos ya no están publicados y desde el catálogo
// la lista nunca sumaría los seis.
import { usedPartSamples } from "./parts";
import { median, round } from "./text";
import type { ComparableGroup, ComparableListing, ComputerCatalogRow, PartObservation, PartRow } from "./types";

/** Un grupo con sus avisos del más barato al más caro. */
export function comparableGroup(id: string, label: string, items: readonly ComparableListing[]): ComparableGroup {
  return {
    id,
    label,
    medianUsd: round(median(items.map((item) => item.priceUsd))),
    n: items.length,
    items: items.map((item) => ({ ...item, priceUsd: round(item.priceUsd) })).sort((a, b) => a.priceUsd - b.priceUsd || a.slug.localeCompare(b.slug)),
  };
}

/**
 * Los grupos que alguna fila publicada nombra: sus iguales (`comparables.id`) y la misma pieza usada
 * (`valuation.parts[].usedSlug`). `cohorts` los junta `buildComputerCatalog` mientras arma las filas.
 */
export function buildComparableGroups(input: {
  rows: readonly ComputerCatalogRow[];
  cohorts: ReadonlyMap<string, ComparableGroup>;
  usedObservations: readonly PartObservation[];
  table: ReadonlyMap<string, PartRow>;
}): ComparableGroup[] {
  const out = new Map<string, ComparableGroup>();
  const samples = usedPartSamples(input.usedObservations);
  for (const row of input.rows) {
    const cohort = row.comparables && input.cohorts.get(row.comparables.id);
    if (cohort) out.set(cohort.id, cohort);
    for (const { usedSlug } of row.valuation?.parts ?? []) {
      if (!usedSlug || out.has(usedSlug)) continue;
      const items = (samples.get(usedSlug) ?? []).flatMap((observation) => (observation.listing ? [observation.listing] : []));
      if (items.length) out.set(usedSlug, comparableGroup(usedSlug, `${input.table.get(usedSlug)?.label ?? usedSlug} usada`, items));
    }
  }
  return [...out.values()];
}
