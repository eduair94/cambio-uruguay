// A year the model cannot have.
//
// The other sources take the year from prose, and prose has other numbers in it: on 2026-12-02 an
// Omoda C5 HEV (a brand that reached Uruguay in 2023) was in the directory as a 1960 car, under the
// "older than 1975" filter next to the Fuscas. Mercado Libre's year is a structured field, so the
// oldest ML advert of a model with enough of them says how old that model gets; an advert from
// another source more than YEAR_SLACK years older than that is a misread, and it leaves the
// catalogue instead of carrying an invented year.
import type { CarListing } from "./types";

export const YEAR_MIN_ADVERTS = 8;
/** Room for the generation before the one ML still lists. */
export const YEAR_SLACK = 5;

/** A model year goes on sale in the second half of the year before it. */
const YEAR_ON_SALE_MONTH = 6;
/** More than any taxi does. */
export const MAX_KM_PER_MONTH = 6_000;

/**
 * A car of this year or the next one cannot have been driven for years: on 2026-12-22 a "BMW 320
 * E21" (the 1975–1983 series) was the only 2027 used car of the directory, with 50,000 km. Either
 * figure may be the wrong one, so the advert leaves instead of being corrected.
 */
function drivenBeforeItExisted(listing: CarListing, now: Date): boolean {
  if (listing.km === null || listing.year < now.getUTCFullYear()) return false;
  const months = (now.getUTCFullYear() - (listing.year - 1)) * 12 + now.getUTCMonth() - YEAR_ON_SALE_MONTH + 1;
  return listing.km > Math.max(0, months) * MAX_KM_PER_MONTH;
}

export function dropImpossibleYears<T extends CarListing>(listings: readonly T[], now = new Date()): { kept: T[]; dropped: T[] } {
  const oldest = new Map<string, { year: number; count: number }>();
  for (const listing of listings) {
    if (listing.source !== "mercadolibre") continue;
    const seen = oldest.get(listing.marketSlug);
    oldest.set(listing.marketSlug, { year: Math.min(seen?.year ?? listing.year, listing.year), count: (seen?.count ?? 0) + 1 });
  }
  const kept: T[] = [];
  const dropped: T[] = [];
  for (const listing of listings) {
    const floor = oldest.get(listing.marketSlug);
    const impossible = drivenBeforeItExisted(listing, now) ||
      listing.source !== "mercadolibre" && !!floor && floor.count >= YEAR_MIN_ADVERTS && listing.year < floor.year - YEAR_SLACK;
    (impossible ? dropped : kept).push(listing);
  }
  return { kept, dropped };
}
