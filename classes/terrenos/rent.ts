import type { YieldModel } from "../propertyyield/estimate";
import type { LandRentCase, LandRow } from "./types";

/** The homes people actually build to rent out: small ones. */
const BEDROOMS = [2, 3] as const;
export const RENT_LOT_M2 = [200, 3_000] as const;

/** A bare lot of a size a house goes on. A rural category at its point is the verdict's business. */
export function canHoldHouse(row: LandRow): boolean {
  return row.kind === "terreno" && row.price.basis === "total" && !row.price.from && !row.building && !row.conditions.length &&
    row.area !== null && row.area.check !== "conflict" && row.area.m2 >= RENT_LOT_M2[0] && row.area.m2 <= RENT_LOT_M2[1];
}

/**
 * What finished houses of the same neighbourhood sell and rent for, set against this lot. `null` when
 * the neighbourhood has too few houses on sale or no rent to look at: a wider zone is not a stand-in.
 */
export function rentCase(row: LandRow, market: Pick<YieldModel, "homesIn">): LandRentCase | null {
  if (!canHoldHouse(row)) return null;
  for (const place of new Set([row.place, row.within])) {
    if (!place) continue;
    const cases = BEDROOMS.flatMap(bedrooms => {
      const homes = market.homesIn(row.department, place, "casa", bedrooms);
      return homes && (homes.annual || homes.season) ? [{ bedrooms, homes }] : [];
    });
    // The better documented rent wins; on a tie, the smaller house.
    const best = cases.sort((a, b) => ((b.homes.annual?.n ?? 0) + (b.homes.season?.n ?? 0)) - ((a.homes.annual?.n ?? 0) + (a.homes.season?.n ?? 0)))[0];
    if (!best) continue;
    const { sale, annual, season } = best.homes;
    return {
      bedrooms: best.bedrooms, houseUsd: sale.medianUsd, houseM2: sale.medianBuiltM2, houses: sale.n,
      roomUsdM2: Math.round((sale.medianUsd - row.price.usd) / sale.medianBuiltM2), annual,
      january: season && { usd: season.januaryUsd, q25Usd: season.q25Usd, q75Usd: season.q75Usd, n: season.n }, place,
    };
  }
  return null;
}
