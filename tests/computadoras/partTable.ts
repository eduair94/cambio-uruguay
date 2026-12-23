import type { PartOffer, PartRow } from "../../classes/computadoras/types";

/** La tabla que tendría el mercado si cada pieza valiera lo que pide su oferta. */
export const tableOf = (offers: readonly PartOffer[]): Map<string, PartRow> => {
  const table = new Map<string, PartRow>();
  for (const entry of offers) {
    for (const slug of entry.slugs) {
      const row = table.get(slug) ?? { slug, role: entry.role, label: entry.label, facts: {}, new: null, used: null, inCatalog: 0, history: [], updatedAt: "" };
      const stat = { medianUsd: entry.priceUsd, p25Usd: entry.priceUsd, minUsd: entry.priceUsd, n: 5 };
      if (entry.condition === "new") row.new ??= { ...stat, sellers: 3, cheapest: null };
      else row.used ??= stat;
      table.set(slug, row);
    }
  }
  return table;
};
