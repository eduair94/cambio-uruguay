// The fuel of an advert that does not state it, taken from its model.
//
// Prose only says "eléctrico" of the car with a strong signal (./normalize.ts, fuelFromText), so a
// Facebook "BYD Yuan Pro 2025" with no description arrives with no fuel and would drop out of the
// electric filter. Mercado Libre labels the fuel on every card, and a model whose ML adverts all
// agree on one fuel is a model sold with that fuel only. The same rule as the body type
// (./bodyType.ts): votes come ONLY from the structured label, never from what prose said, so a
// guess cannot teach the model a fuel and come back multiplied.
import { engineOf } from "./normalize";
import type { CarFuel, CarListing } from "./types";

export const FUEL_MIN_ADVERTS = 8;
/** Stricter than the body's 90 %: a model with both a hybrid and a petrol version must not get one. */
export const FUEL_MIN_SHARE = 0.95;

export function attachModelFuel<T extends CarListing>(listings: readonly T[]): T[] {
  const votes = new Map<string, Map<CarFuel, number>>();
  for (const listing of listings) {
    if (listing.source !== "mercadolibre" || !listing.fuel) continue;
    const byFuel = votes.get(listing.marketSlug) ?? new Map<CarFuel, number>();
    byFuel.set(listing.fuel, (byFuel.get(listing.fuel) ?? 0) + 1);
    votes.set(listing.marketSlug, byFuel);
  }
  const dominant = new Map<string, CarFuel>();
  for (const [slug, byFuel] of votes) {
    const total = [...byFuel.values()].reduce((sum, count) => sum + count, 0);
    if (total < FUEL_MIN_ADVERTS) continue;
    const [top] = [...byFuel].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    if (top && top[1] / total >= FUEL_MIN_SHARE) dominant.set(slug, top[0]);
  }
  return listings.map(listing => {
    const fuel = dominant.get(listing.marketSlug);
    if (!fuel || listing.fuel === fuel) return listing;
    // "Eléctrico" read from prose against a model that only burns fuel: fb-1185847877272541, a
    // "BYD S1 automática" whose description states a 1.5 engine, sat in the electric filter next
    // to twelve ML BYD S1 1.5 on nafta. Mercado Libre's own label is never overruled.
    if (listing.fuel === "electrico" && fuel !== "electrico" && listing.source !== "mercadolibre" && listing.engine === "EV")
      return { ...listing, fuel, engine: engineOf(`${listing.title} ${listing.specText ?? ""}`.trim()) };
    if (listing.fuel) return listing;
    // An electric model's cohort is engine "EV" (./enrich.ts); a title without one joins it.
    return { ...listing, fuel, engine: fuel === "electrico" && !listing.engine ? "EV" : listing.engine };
  });
}
