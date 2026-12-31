// Which homes on sale are an opportunity to buy and rent out (/oportunidades-compra-para-alquilar-uruguay).
//
// Pure. One rule: with a cautious rent, it leaves more a year, costs taken out (net.ts), than the usual
// home of its zone and type. The cautious rent is the lowest of its range, or the one its tenant pays
// today when the advert says it. Everything else is a reason to leave an advert out, because an advert that
// "yields" a lot is, more often than a bargain, an advert we misread or a home with a problem.
import type { PublicSaleListing } from "../propertysales/types";
import type { AskingEstimate } from "./askingModel";
import type { RentalDeal, RentalDealWarning, SaleRentability } from "./types";
import { flatten } from "../rentals/normalize";
import { isPriceEvidence } from "../propertysales/currency";
import { namesAnotherPlace, needsWork, wantsUpdating } from "./advertText";

export const DEAL_POLICY = Object.freeze({
  /** Adverts behind the rent, and how wide its range may be (high over low). */
  minimumComparables: 10,
  /** The same, counting how alike they are: forty homes that hardly resemble this one are not forty. */
  minimumEffective: 8,
  widestRange: 2.2,
  /** Surface against the typical one of the comparables: beyond it, the estimate extrapolates. */
  areaBand: [0.6, 1.6] as const,
  /** Adverts with an estimate a zone needs for a usual yield of its own; else the department's. */
  minimumZone: { barrio: 8, departamento: 20 },
  /** Asking less than half of what similar homes ask is a typo, a share or a problem, not a bargain. */
  impossibleGapPct: 45,
  /** From here the page says to find out why. */
  farBelowGapPct: 25,
  /** Common expenses against the estimated rent: over the second, few tenants pay both. */
  highExpenses: 0.3,
  impossibleExpenses: 0.6,
  /** An advert last read longer ago than this may be gone. */
  staleDays: 10,
  seenDaysAgo: 4,
});

const DAY = 86_400_000;
/** A home that cannot be let as it is, whatever it would rent for. */
const NOT_RENTABLE: PublicSaleListing["conditions"] = ["needs_renovation", "project"];
const CONDITION_WARNINGS = ["extra_purchase_costs", "special_layout", "optional_parking"] as const;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b), middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}
const round1 = (value: number) => Math.round(value * 10) / 10;

const zoneOf = (row: PublicSaleListing) =>
  flatten(row.neighborhood) ? `${flatten(row.department)}|${flatten(row.neighborhood)}|${row.propertyType}` : null;
const departmentOf = (row: PublicSaleListing) => `${flatten(row.department)}|${row.propertyType}`;

/** The same home offered by two agencies, or on two portals. */
const copyOf = (row: PublicSaleListing, priceUsd: number) =>
  [departmentOf(row), flatten(row.neighborhood || row.locality), row.bedrooms, row.bathrooms, priceUsd].join("|");

/** What the estimate knows about itself and the catalogue does not publish. */
export interface RentEvidence {
  effectiveN: number;
  typicalAreaM2: number | null;
  expensesUsd: number | null;
  /** Net yield with this monthly rent, in percent. */
  net: (rentUsd: number) => number;
}
const alike = (surface: number, typical: number | null): boolean =>
  typical !== null && surface / typical >= DEAL_POLICY.areaBand[0] && surface / typical <= DEAL_POLICY.areaBand[1];

export function rentalDeals(
  rows: readonly PublicSaleListing[],
  estimates: ReadonlyMap<string, SaleRentability>,
  evidence: ReadonlyMap<string, RentEvidence>,
  /** What similar homes on sale ask, without this advert. */
  askingPrice: (row: PublicSaleListing) => AskingEstimate | null,
  now: number,
): Map<string, RentalDeal> {
  const yields = new Map<string, number[]>();
  for (const row of rows) {
    const net = estimates.get(row.key)?.annual?.netPct;
    if (net === undefined) continue;
    for (const key of [zoneOf(row), departmentOf(row)]) {
      if (!key) continue;
      const list = yields.get(key);
      if (list) list.push(net); else yields.set(key, [net]);
    }
  }
  const usual = new Map([...yields].map(([key, values]) => [key, { pct: median(values), n: values.length }]));

  const deals = new Map<string, RentalDeal>(), taken = new Set<string>();
  const newest = [...rows].sort((a, b) => b.lastSeen.localeCompare(a.lastSeen) || a.key.localeCompare(b.key));
  for (const row of newest) {
    if (!isPriceEvidence(row)) continue;
    const estimate = estimates.get(row.key), annual = estimate?.annual, own = evidence.get(row.key);
    if (!estimate || !annual || !own || own.effectiveN < DEAL_POLICY.minimumEffective || annual.scope === "departamento" || annual.n < DEAL_POLICY.minimumComparables) continue;
    if (annual.highUsd > annual.lowUsd * DEAL_POLICY.widestRange) continue;
    if (row.conditions.some(condition => NOT_RENTABLE.includes(condition)) || needsWork(row) || namesAnotherPlace(row)) continue;
    // Somebody lives there: without what they pay, nobody knows what it leaves.
    const occupied = row.conditions.includes("occupied");
    if (occupied && annual.declaredRentUsd === null) continue;
    const age = now - Date.parse(row.lastSeen);
    if (!(age <= DEAL_POLICY.staleDays * DAY)) continue;

    const zoneKey = zoneOf(row), barrio = zoneKey ? usual.get(zoneKey) : undefined, department = usual.get(departmentOf(row));
    const zoneScope = barrio && barrio.n >= DEAL_POLICY.minimumZone.barrio ? "barrio" as const : "departamento" as const;
    const zone = zoneScope === "barrio" ? barrio! : department;
    if (!zone || (zoneScope === "departamento" && zone.n < DEAL_POLICY.minimumZone.departamento)) continue;
    const { expensesUsd } = own, declared = annual.declaredRentUsd;
    // A tenant who pays more than the range is not proof that the next one will.
    const basis = declared !== null && declared <= annual.highUsd ? "declared" as const : "lowest" as const;
    const rentUsd = basis === "declared" ? declared! : annual.lowUsd, score = own.net(rentUsd);
    if (score <= zone.pct) continue;
    if (expensesUsd !== null && expensesUsd > annual.rentUsd * DEAL_POLICY.impossibleExpenses) continue;
    const surface = row.areas.built ?? row.areas.total ?? row.areas.reported;
    if (!surface || !alike(surface, own.typicalAreaM2)) continue;

    // Last, because it is the one that costs: what the homes like this one ask.
    const asking = askingPrice(row);
    if (!asking || asking.scope === "departamento" || !alike(surface, asking.typicalAreaM2)) continue;
    const priceGapPct = 100 * (1 - estimate.priceUsd / asking.usd);
    if (priceGapPct > DEAL_POLICY.impossibleGapPct) continue;

    const copy = copyOf(row, estimate.priceUsd);
    if (taken.has(copy)) continue;
    taken.add(copy);
    const warnings: RentalDealWarning[] = [];
    if (priceGapPct >= DEAL_POLICY.farBelowGapPct) warnings.push("price_far_below");
    if (occupied || declared !== null) warnings.push("tenant_inside");
    if (wantsUpdating(row)) warnings.push("wants_updating");
    if (expensesUsd === null && row.propertyType === "apartamento") warnings.push("expenses_unknown");
    if (expensesUsd !== null && expensesUsd > annual.rentUsd * DEAL_POLICY.highExpenses) warnings.push("expenses_high");
    if (annual.summerMarket) warnings.push("summer_market");
    for (const condition of CONDITION_WARNINGS) if (row.conditions.includes(condition)) warnings.push(condition);
    if (age > DEAL_POLICY.seenDaysAgo * DAY) warnings.push("seen_days_ago");
    deals.set(row.key, { score: Math.round(score * 100) / 100, rentUsd, basis, zonePct: round1(zone.pct), zoneN: zone.n, zoneScope, priceGapPct: Math.round(priceGapPct), warnings });
  }
  return deals;
}
