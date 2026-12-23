// El análisis de `/analisis-computadoras-uruguay`: qué conviene comprar usado, qué placa y qué
// procesador rinden más por dólar, cómo se movieron los precios y si conviene armar o comprar armada.
// Lo calcula el job con la tabla de piezas, las ofertas y el catálogo de la misma corrida.
import { median, quantile, round } from "./text";
import type { BudgetComparison, BuildGrid, ComputerCatalogRow, PartOffer, PartRole, PartRow, PartsAnalysis, RoleTrend, SavingRow, TrendRow, ValueRow } from "./types";

export const ANALYSIS_POLICY = {
  /** Avisos o PCs para publicar una comparación. */
  minSample: 8,
  /** Una nueva igual o mejor a este precio o menos vuelve inútil el precio nuevo de la otra. */
  outpricedShare: 0.75,
  trendDays: 30,
  trendMinDays: 14,
  /** Piezas con precio en las dos puntas para publicar la tendencia de un rubro. */
  trendMinParts: 4,
  /** Ofertas de hoy para publicar el movimiento de una pieza sola. */
  trendMinOffers: 5,
  /** Más que esto en un mes no es el precio de la pieza: es otra mezcla de avisos. */
  trendMaxPct: 45,
} as const;
const BUDGET_ANCHORS = [500, 800, 1000, 1500, 2000, 3000];

const pctOf = (from: number, to: number): number => Math.round((to / from - 1) * 100);

/** `gpu:rtx-3060` sobra cuando están la de 8 y la de 12 GB; una mother se cuenta por chipset, no por zócalo. */
function withoutAggregates(parts: readonly PartRow[]): PartRow[] {
  const slugs = parts.map((row) => row.slug);
  return parts.filter((row) => row.role !== "case" && row.role !== "cooler" && !row.slug.startsWith("motherboard:socket-") && !(row.role === "gpu" && slugs.some((slug) => slug.startsWith(`${row.slug}-`) && /^-\d+gb$/.test(slug.slice(row.slug.length)))));
}

function valueRows(parts: readonly PartRow[], scores: ReadonlyMap<string, number>, role: PartRole): ValueRow[] {
  const rows = parts.filter((row) => row.role === role && scores.has(row.slug) && (row.new || row.used));
  return rows
    .map((row): ValueRow => {
      const score = scores.get(row.slug)!;
      const outpriced = !!row.new && rows.some((other) => other !== row && other.new && scores.get(other.slug)! >= score && other.new.medianUsd <= row.new!.medianUsd * ANALYSIS_POLICY.outpricedShare);
      const per100 = (usd: number | undefined): number | null => (usd ? Math.round((score / usd) * 1000) / 10 : null);
      return {
        slug: row.slug,
        label: row.label,
        score,
        year: row.facts.year ?? null,
        vramGb: row.facts.vramGb ?? null,
        newUsd: row.new?.medianUsd ?? null,
        newN: row.new?.n ?? 0,
        usedUsd: row.used?.medianUsd ?? null,
        usedN: row.used?.n ?? 0,
        newPer100: per100(row.new?.medianUsd),
        usedPer100: per100(row.used?.medianUsd),
        outpriced,
      };
    })
    .sort((a, b) => b.score - a.score || a.slug.localeCompare(b.slug));
}

function savingRows(parts: readonly PartRow[], outpriced: ReadonlySet<string>): SavingRow[] {
  return parts
    .filter((row) => row.new && row.used && !outpriced.has(row.slug))
    .map((row): SavingRow => ({
      slug: row.slug,
      role: row.role,
      label: row.label,
      newUsd: row.new!.medianUsd,
      newN: row.new!.n,
      usedUsd: row.used!.medianUsd,
      usedN: row.used!.n,
      savingUsd: row.new!.medianUsd - row.used!.medianUsd,
      savingPct: -pctOf(row.new!.medianUsd, row.used!.medianUsd),
    }))
    .sort((a, b) => b.savingPct - a.savingPct || a.slug.localeCompare(b.slug));
}

const dayBefore = (day: string, days: number): string => new Date(Date.parse(`${day}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);

/** El precio de una punta: la mediana de tres días, para que no la decida la tienda que faltó uno. */
function endOf(row: PartRow, state: "new" | "used", days: ReadonlySet<string>): number | null {
  const values = row.history.filter((entry) => days.has(entry.day)).map((entry) => (state === "new" ? entry.newUsd : entry.usedUsd)).filter((value): value is number => !!value);
  return values.length ? median(values) : null;
}

export function trendOf(parts: readonly PartRow[], today: string): PartsAnalysis["trend"] {
  const days = [...new Set(parts.flatMap((row) => row.history.map((entry) => entry.day)))].filter((day) => day <= today && day >= dayBefore(today, ANALYSIS_POLICY.trendDays)).sort();
  const fromDay = days[0];
  const toDay = days.at(-1);
  if (!fromDay || !toDay || fromDay > dayBefore(toDay, ANALYSIS_POLICY.trendMinDays)) return null;
  const first = new Set(days.slice(0, 3));
  const last = new Set(days.slice(-3));
  const rows: TrendRow[] = [];
  const roles: RoleTrend[] = [];
  for (const role of [...new Set(parts.map((row) => row.role))]) {
    for (const state of ["new", "used"] as const) {
      const pairs = parts.filter((row) => row.role === role).flatMap((row) => {
        const from = endOf(row, state, first);
        const to = endOf(row, state, last);
        return from && to ? [{ row, from, to }] : [];
      });
      for (const { row, from, to } of pairs) {
        if ((row[state]?.n ?? 0) >= ANALYSIS_POLICY.trendMinOffers && Math.abs(pctOf(from, to)) <= ANALYSIS_POLICY.trendMaxPct) rows.push({ slug: row.slug, role, label: row.label, state, fromUsd: round(from), toUsd: round(to), pct: pctOf(from, to) });
      }
      if (pairs.length < ANALYSIS_POLICY.trendMinParts) continue;
      const points = days.flatMap((day) => {
        const ratios = pairs.flatMap(({ row, from }) => {
          const value = endOf(row, state, new Set([day]));
          return value ? [Math.log(value / from)] : [];
        });
        return ratios.length >= pairs.length * 0.6 ? [{ day, index: round(100 * Math.exp(median(ratios)), 0.1) }] : [];
      });
      roles.push({ role, state, n: pairs.length, pct: Math.round((Math.exp(median(pairs.map(({ from, to }) => Math.log(to / from)))) - 1) * 100), points });
    }
  }
  return {
    fromDay,
    toDay,
    days: Math.round((Date.parse(toDay) - Date.parse(fromDay)) / 86_400_000),
    roles,
    parts: rows.sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct) || a.slug.localeCompare(b.slug)).slice(0, 24),
  };
}

/** Las PCs de escritorio usadas que se venden armadas, sin monitor, con procesador y placa a la vista. */
function armedOf(rows: readonly ComputerCatalogRow[], budgetUsd: number): BudgetComparison["armed"] {
  const pcs = rows.filter((row) => row.kind === "desktop" && row.performance && !row.performance.approx && row.gpuDedicated && !row.faults.length && !row.currencyInferred && !row.includes.monitor && row.priceUsd <= budgetUsd && row.priceUsd >= budgetUsd * 0.8);
  if (pcs.length < ANALYSIS_POLICY.minSample) return null;
  const scores = pcs.map((row) => row.performance!.score);
  return { n: pcs.length, medianUsd: round(median(pcs.map((row) => row.priceUsd))), medianScore: Math.round(median(scores)), topScore: Math.round(quantile(scores, 0.9)) };
}

export function buildPartsAnalysis(input: { parts: readonly PartRow[]; offers: readonly PartOffer[]; rows: readonly ComputerCatalogRow[]; grid: BuildGrid; now: Date }): PartsAnalysis {
  const parts = withoutAggregates(input.parts);
  const scores = new Map<string, number>();
  for (const offer of input.offers) if (offer.score != null) for (const slug of offer.slugs) scores.set(slug, offer.score);
  const cpus = valueRows(parts, scores, "cpu");
  const gpus = valueRows(parts, scores, "gpu");
  const savings = savingRows(parts, new Set([...cpus, ...gpus].filter((row) => row.outpriced).map((row) => row.slug)));
  const roles = [...new Set(savings.map((row) => row.role))];
  const { budgets, builds, grid } = input.grid;
  const pick = (mode: "nuevo" | "mixto", budget: number) => builds[grid.juegos[mode][budgets.indexOf(budget)] ?? -1] ?? null;
  return {
    generatedAt: input.now.toISOString(),
    minSample: ANALYSIS_POLICY.minSample,
    counts: {
      offers: input.offers.length,
      stores: new Set(input.offers.filter((offer) => offer.source === "store").map((offer) => offer.sellerId)).size,
      newOffers: input.offers.filter((offer) => offer.condition === "new").length,
      usedOffers: input.offers.filter((offer) => offer.condition === "used").length,
    },
    savings,
    savingsByRole: roles.map((role) => {
      const own = savings.filter((row) => row.role === role).map((row) => row.savingPct);
      return { role, n: own.length, medianPct: Math.round(median(own)) };
    }).filter((row) => row.n >= 3).sort((a, b) => b.medianPct - a.medianPct),
    cpus,
    gpus,
    trend: trendOf(parts, input.now.toISOString().slice(0, 10)),
    budgets: BUDGET_ANCHORS.map((budgetUsd) => ({ budgetUsd, nuevo: pick("nuevo", budgetUsd), mixto: pick("mixto", budgetUsd), armed: armedOf(input.rows, budgetUsd) })),
  };
}
