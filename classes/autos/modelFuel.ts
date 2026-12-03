// The fuel of an advert that does not state it, taken from its model.
//
// Prose only says "eléctrico" of the car with a strong signal (./normalize.ts, fuelFromText), so a
// Facebook "BYD Yuan Pro 2025" with no description arrives with no fuel and would drop out of the
// electric filter. Mercado Libre labels the fuel on every card, and a model whose ML adverts all
// agree on one fuel is a model sold with that fuel only. The same rule as the body type
// (./bodyType.ts): votes come ONLY from the structured label, never from what prose said, so a
// guess cannot teach the model a fuel and come back multiplied.
import { engineOf, fuelFromText } from "./normalize";
import type { CarFuel, CarListing } from "./types";

export const FUEL_MIN_ADVERTS = 8;
/** Stricter than the body's 90 %: a model with both a hybrid and a petrol version must not get one. */
export const FUEL_MIN_SHARE = 0.95;
/**
 * Before this year an "electric" label needs a second sign: the title saying so or a model sold mostly
 * electric. On 2026-12-03 a March 1.6 and a Sentra of 2014 (ML's own label, ticked wrong by the seller),
 * a 206 of 2008 and a Corolla of 1998 were the electric cars that headed the order by running cost.
 * From this year on the real ones (2008e, e-208, Kangoo) share their model with hundreds on nafta.
 */
export const ELECTRIC_LABEL_TRUSTED_FROM = 2018;

/**
 * The fuel used to compare insurance. "Electric" counts when the title says so, when the model is sold
 * mostly electric, or when it is Mercado Libre's own label of a car from `ELECTRIC_LABEL_TRUSTED_FROM` on
 * (a Smart 3, an E-Mokka whose adverts are all retired). Elsewhere some dealers tick "eléctrico" on
 * everything: a Jeep Compass 2014, a Kia Rio 2018, a Fiat Argo 2024 on Facebook.
 */
export function insuranceFuelOf(
  listing: Pick<CarListing, "marketSlug" | "fuel" | "title" | "year" | "source">,
  electricModels: ReadonlySet<string>,
): CarFuel | null {
  const said = fuelFromText(listing.title);
  if (said === "electrico" || said === "hibrido") return said;
  if (listing.fuel !== "electrico" || electricModels.has(listing.marketSlug)) return listing.fuel;
  return listing.source === "mercadolibre" && listing.year >= ELECTRIC_LABEL_TRUSTED_FROM ? "electrico" : null;
}

/** Models with at least half of their adverts electric. */
export function mostlyElectricModels(listings: ReadonlyArray<{ marketSlug: string; fuel: CarFuel | null }>): Set<string> {
  const counts = new Map<string, { electric: number; total: number }>();
  for (const { marketSlug, fuel } of listings) {
    const count = counts.get(marketSlug) ?? { electric: 0, total: 0 };
    count.total += 1;
    if (fuel === "electrico") count.electric += 1;
    counts.set(marketSlug, count);
  }
  return new Set([...counts].filter(([, { electric, total }]) => electric / total >= 0.5).map(([slug]) => slug));
}

export function attachModelFuel<T extends CarListing>(listings: readonly T[]): T[] {
  const votes = new Map<string, Map<CarFuel, number>>();
  for (const listing of listings) {
    if (listing.source !== "mercadolibre" || !listing.fuel) continue;
    const byFuel = votes.get(listing.marketSlug) ?? new Map<CarFuel, number>();
    byFuel.set(listing.fuel, (byFuel.get(listing.fuel) ?? 0) + 1);
    votes.set(listing.marketSlug, byFuel);
  }
  const dominant = new Map<string, CarFuel>();
  const mostlyBurns = new Set<string>();
  for (const [slug, byFuel] of votes) {
    const total = [...byFuel.values()].reduce((sum, count) => sum + count, 0);
    if (total < FUEL_MIN_ADVERTS) continue;
    if ((byFuel.get("electrico") ?? 0) / total < 0.5) mostlyBurns.add(slug);
    const [top] = [...byFuel].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    if (top && top[1] / total >= FUEL_MIN_SHARE) dominant.set(slug, top[0]);
  }
  return listings.map(listing => {
    const fuel = dominant.get(listing.marketSlug);
    if (
      listing.fuel === "electrico" && listing.year < ELECTRIC_LABEL_TRUSTED_FROM &&
      mostlyBurns.has(listing.marketSlug) && fuelFromText(listing.title) !== "electrico"
    )
      return { ...listing, fuel: fuel ?? fuelFromText(listing.title), engine: engineOf(listing.title) };
    if (!fuel || listing.fuel === fuel) return listing;
    // "Eléctrico" read from prose against a model that only burns fuel: fb-1185847877272541, a
    // "BYD S1 automática" whose description states a 1.5 engine, sat in the electric filter next
    // to twelve ML BYD S1 1.5 on nafta. Mercado Libre's own label is not overruled here.
    if (listing.fuel === "electrico" && fuel !== "electrico" && listing.source !== "mercadolibre" && listing.engine === "EV")
      return { ...listing, fuel, engine: engineOf(`${listing.title} ${listing.specText ?? ""}`.trim()) };
    if (listing.fuel) return listing;
    // An electric model's cohort is engine "EV" (./enrich.ts); a title without one joins it.
    return { ...listing, fuel, engine: fuel === "electrico" && !listing.engine ? "EV" : listing.engine };
  });
}
