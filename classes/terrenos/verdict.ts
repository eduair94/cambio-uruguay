import { canHoldHouse } from "./rent";
import type { LandOpportunity, LandReason, LandRow } from "./types";

/** Every limit of the opportunities, in one place; docs/app/TERRENOS.md says how each was measured. */
export const LAND_POLICY = Object.freeze({
  /** Percent below what similar land asks. A farm varies more, so it takes more to call it cheap. */
  gap: { terreno: 20, chacra: 30 },
  /** The same, when the reason is what could be built and rented there. */
  rentGap: 10,
  /** Beyond this the advert is usually not selling what it seems to: it is shown, never recommended. */
  gapMax: 55,
  /** p75/p25 − 1 of the similar adverts. Above `spread` they do not agree on a price themselves. */
  spread: 0.6, tight: 0.45,
  /**
   * US$ left per built m² after paying the land, up to the price of a finished house of the place.
   * It is this site's own bar: no official construction cost per m² is published in Uruguay.
   */
  roomUsdM2: 1_500,
  /** Percent of new dwellings between the censuses of 2011 and 2023, or of surface built since 2015. */
  growthPct: 25,
});

/** Something the advert or a public map says that a price below the rest does not make up for. */
export function landVeto(row: LandRow): boolean {
  return row.building === true || row.titlePlace !== null || row.conditions.length > 0 || row.price.from || row.area === null || row.area.check === "conflict" ||
    row.soil?.flood === "alta" || row.soil?.flood === "media" || row.soil?.flood === "costera" ||
    // Rural land cannot be divided into house lots (Ley 18.308, art. 31): a "lot" there is another thing.
    (row.kind === "terreno" && row.soil?.category === "rural");
}

export function cheaperThanSimilar(row: LandRow): boolean {
  const { compare } = row;
  if (!compare || row.kind === "campo" || row.usdM2 === null) return false;
  return compare.spread <= LAND_POLICY.spread && row.usdM2 < compare.p25 && compare.gapPct >= LAND_POLICY.gap[row.kind] && compare.gapPct <= LAND_POLICY.gapMax;
}

/** Room to build and rent, on land that already asks less than similar land. */
function worthBuilding(row: LandRow): boolean {
  return canHoldHouse(row) && row.rent !== null && row.rent.roomUsdM2 >= LAND_POLICY.roomUsdM2 &&
    row.compare !== null && row.compare.spread <= LAND_POLICY.spread && row.compare.gapPct >= LAND_POLICY.rentGap && row.compare.gapPct <= LAND_POLICY.gapMax;
}

/** The place itself, not the one around it, added homes well above the country (19 % in those years). */
const growing = (row: LandRow): boolean => row.growth !== null && row.growth.own &&
  ((row.growth.dwellingsPct ?? 0) >= LAND_POLICY.growthPct || (row.growth.builtSince2015Pct ?? 0) >= LAND_POLICY.growthPct);

/**
 * What makes a land worth a look, or `null`. The place growing is a reason that adds to another one,
 * never enough by itself: it says nothing about this price.
 */
export function landOpportunity(row: LandRow): LandOpportunity | null {
  if (landVeto(row)) return null;
  const reasons: LandReason[] = [];
  if (cheaperThanSimilar(row)) reasons.push("price");
  if (worthBuilding(row)) reasons.push("rent");
  if (!reasons.length) return null;
  if (growing(row)) reasons.push("growth");
  const solid = row.kind === "terreno" && reasons[0] === "price" && row.compare!.spread <= LAND_POLICY.tight && row.area!.check === "confirmed";
  return { level: solid ? "solid" : "exploratory", reasons };
}

/** Default order of the directory: opportunities, then how much below similar land each one asks. */
export function landRank(row: LandRow): number {
  const { opportunity, compare } = row;
  const gap = compare && compare.spread <= 0.8 && compare.gapPct <= LAND_POLICY.gapMax ? Math.max(-60, compare.gapPct) : null;
  if (opportunity) return (opportunity.level === "solid" ? 2_000 : 1_000) + opportunity.reasons.length * 100 + (gap ?? 0);
  return (gap ?? -70) - (row.image ? 0 : 20) - (landVeto(row) ? 10 : 0);
}
