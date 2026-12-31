// A home sold before it is built, against the finished ones of today (/apartamentos-en-pozo-uruguay).
//
// Pure. Two questions, each with its own estimate and both with today's prices: what a finished home
// like it asks, and what it would rent for. Nothing here supposes that prices rise, nor that the home
// is handed over on time. Without a date or a surface it gets no figure.
import { quantile } from "../marketseries/stats";
import type { PublicSaleListing } from "../propertysales/types";
import { deliveryMonth, occupancyCostPct, saysPromoted } from "../propertysales/presaleText";
import type { AskingEstimate } from "./askingModel";
import { DEAL_POLICY } from "./deals";
import { netYieldPct } from "./net";
import { saleArea } from "./observations";
import type { Presale, PresaleSummary } from "./types";

export const PRESALE_POLICY = Object.freeze({
  /** Paid on handover when the advert does not say how much: the median of the ones that do (30/12/2026). */
  usualCostPct: 4,
  /** Further than this from a finished one, it is more likely a figure we misread. */
  impossibleGapPct: DEAL_POLICY.impossibleGapPct,
  /** Gross yield a year. Outside it the comparables do not describe the home (estimate.ts, `grossBand`). */
  grossBand: [1, 12] as const,
  /** Adverts with figures a zone needs for a row of its own. */
  minimumZone: 8,
  /** The years over which the wait without rent is spread. */
  years: 10,
});

const round = (value: number, digits = 0): number => Number(value.toFixed(digits));

/** Enough homes alike, and not an extrapolation. */
export function supports(estimate: AskingEstimate | null, areaM2: number): estimate is AskingEstimate {
  if (!estimate || estimate.scope === "departamento" || estimate.n < DEAL_POLICY.minimumComparables || estimate.effectiveN < DEAL_POLICY.minimumEffective) return false;
  if (estimate.highUsd > estimate.lowUsd * DEAL_POLICY.widestRange || estimate.typicalAreaM2 === null) return false;
  const size = areaM2 / estimate.typicalAreaM2;
  return size >= DEAL_POLICY.areaBand[0] && size <= DEAL_POLICY.areaBand[1];
}

export function monthsUntil(month: string, now: string): number {
  const at = (iso: string) => Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7));
  return Math.max(0, at(month) - at(now));
}

export function presaleOf(
  row: PublicSaleListing, now: string,
  home: { priceUsd: number; areaM2: number | null; expensesUsd: number | null; summerMarket: boolean },
  estimates: { finished: () => AskingEstimate | null; rent: () => AskingEstimate | null },
): Presale {
  const text = `${row.title}. ${row.description}`, deliveryOn = deliveryMonth(text, row.lastSeen), costPct = occupancyCostPct(text);
  const totalUsd = home.priceUsd * (1 + (costPct ?? PRESALE_POLICY.usualCostPct) / 100);
  const said = { version: 1 as const, deliveryOn, costPct, promoted: saysPromoted(text), totalUsd: round(totalUsd) };
  if (!deliveryOn || home.areaM2 === null) return { ...said, outOfScale: false, finished: null, rent: null };

  const finished = estimates.finished(), rent = estimates.rent();
  const gapPct = finished ? 100 * (totalUsd / finished.usd - 1) : NaN;
  // A price that cannot be this home's says nothing about its rent either.
  if (supports(finished, home.areaM2) && Math.abs(gapPct) > PRESALE_POLICY.impossibleGapPct) return { ...said, outOfScale: true, finished: null, rent: null };
  const grossPct = rent ? 1200 * rent.usd / totalUsd : NaN;
  const months = PRESALE_POLICY.years * 12, net = supports(rent, home.areaM2) && grossPct >= PRESALE_POLICY.grossBand[0] && grossPct <= PRESALE_POLICY.grossBand[1]
    ? netYieldPct({ priceUsd: totalUsd, rentUsd: rent.usd, expensesUsd: home.expensesUsd, summerMarket: home.summerMarket }) : null;
  return {
    ...said, outOfScale: false,
    finished: supports(finished, home.areaM2)
      ? { usd: round(finished.usd), lowUsd: round(finished.lowUsd), highUsd: round(finished.highUsd), n: finished.n, scope: finished.scope, gapPct: round(gapPct, 1) } : null,
    rent: rent && net !== null ? {
      usd: round(rent.usd), lowUsd: round(rent.lowUsd), highUsd: round(rent.highUsd), n: rent.n, scope: rent.scope, summerMarket: home.summerMarket,
      grossPct: round(grossPct, 2), netPct: round(net, 2),
      decadePct: round(net * Math.max(0, months - monthsUntil(deliveryOn, now)) / months, 2),
    } : null,
  };
}

const median = (values: number[], digits: number): number | null =>
  values.length ? round(quantile([...values].sort((a, b) => a - b), 0.5), digits) : null;

/** The adverts with figures, together and by zone: whether the wait comes with a discount. */
export function presaleSummary(sales: readonly PublicSaleListing[], presales: ReadonlyMap<string, Presale>, priceErrorPct: number | null): PresaleSummary | null {
  type Seen = { row: PublicSaleListing; presale: Presale };
  const seen = sales.flatMap((row): Seen[] => {
    const presale = presales.get(row.key);
    return presale?.finished ? [{ row, presale }] : [];
  });
  const figures = (rows: readonly Seen[]) => ({
    homes: rows.length,
    gapPct: median(rows.map(({ presale }) => presale.finished!.gapPct), 1)!,
    netPct: median(rows.flatMap(({ presale }) => presale.rent ? [presale.rent.netPct] : []), 1),
    m2Usd: median(rows.flatMap(({ row, presale }) => { const area = saleArea(row); return area ? [presale.totalUsd / area] : []; }), 0),
  });
  if (seen.length < PRESALE_POLICY.minimumZone) return null;
  const zones = new Map<string, Seen[]>();
  for (const item of seen) {
    if (item.row.propertyType !== "apartamento" || !item.row.neighborhood) continue;
    const key = `${item.row.department}|${item.row.neighborhood}`, list = zones.get(key);
    if (list) list.push(item); else zones.set(key, [item]);
  }
  return {
    ...figures(seen), adverts: presales.size, priceErrorPct,
    zones: [...zones.values()].filter(rows => rows.length >= PRESALE_POLICY.minimumZone)
      .map(rows => ({ department: rows[0]!.row.department, neighborhood: rows[0]!.row.neighborhood, ...figures(rows) }))
      .sort((a, b) => b.homes - a.homes || a.neighborhood.localeCompare(b.neighborhood)),
  };
}
