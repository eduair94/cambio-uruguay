// Los años de un modelo, uno por uno: cuántos avisos hay, desde cuánto y la foto de uno de ellos. Y la
// foto que representa al modelo en la portada, en la página de su marca y en la suya.
//
// La foto es la de un aviso vigente, nunca de catálogo. Se elige con una regla y no al azar porque la
// página se reescribe cada hora: el aviso más viejo entre los buenos es el que menos cambia.
import { photoRejection } from "./llm/vision";
import { pricedListings } from "./modelOffer";
import { risksOf } from "./riskAnalyze";
import { safeSourcePicture } from "./sources/registry";
import type { PublicCarModelYear } from "./publicTypes";
import type { CarListing } from "./types";

/** Quien sube una o dos fotos suele mostrar un detalle o el tablero en la primera. */
const MIN_PHOTOS = 5;

/** 0 = automotora con galería, 1 = particular con galería, 2 = cualquier otra; null = no sirve. */
function photoRank(listing: CarListing): number | null {
  // Las direcciones de Facebook vencen a los ~4 días.
  if (listing.source === "facebook" || !safeSourcePicture(listing.source, listing.picture)) return null;
  if (listing.flags.length || photoRejection(listing.photoCheck, listing.km) || risksOf(listing).length) return null;
  if (listing.source !== "mercadolibre" || (listing.pictureCount ?? 0) < MIN_PHOTOS) return 2;
  return listing.sellerType === "dealer" ? 0 : 1;
}

function bestPhoto(group: readonly CarListing[]): { photo: string; rank: number } | null {
  const [best] = group
    .map(listing => ({ listing, rank: photoRank(listing) }))
    .filter((row): row is { listing: CarListing; rank: number } => row.rank !== null)
    .sort((a, b) => a.rank - b.rank || a.listing.firstSeen.localeCompare(b.listing.firstSeen) || a.listing.key.localeCompare(b.listing.key));
  return best ? { photo: safeSourcePicture(best.listing.source, best.listing.picture)!, rank: best.rank } : null;
}

/** La foto que representa a un grupo cualquiera de avisos vigentes; null si ninguna sirve. */
export const groupPhoto = (group: readonly CarListing[]): string | null => bestPhoto(group)?.photo ?? null;

const byModelYear = (group: readonly CarListing[]) => {
  const years = new Map<number, CarListing[]>();
  for (const listing of group) years.set(listing.year, [...(years.get(listing.year) ?? []), listing]);
  return [...years].map(([year, listings]) => ({ year, listings, best: bestPhoto(listings) }));
};

const photoOfYears = (rows: ReturnType<typeof byModelYear>): string | null => {
  const [common] = rows
    .filter(row => row.best && row.best.rank < 2)
    .sort((a, b) => b.listings.length - a.listings.length || b.year - a.year);
  return common?.best?.photo ?? null;
};

/** La foto que representa a UN modelo: la del año con más avisos, si alguno de ellos tiene galería. */
export const modelPhoto = (group: readonly CarListing[]): string | null => photoOfYears(byModelYear(group)) ?? groupPhoto(group);

export interface ModelAvailability {
  /** Del año con más avisos, si alguno de ellos tiene galería; si no, la mejor del modelo. */
  photo: string | null;
  /** Del más nuevo al más viejo; suman todos los avisos vigentes del modelo. */
  byYear: PublicCarModelYear[];
}

/** `group`: los avisos vigentes de UN modelo. */
export function buildModelAvailability(group: readonly CarListing[]): ModelAvailability {
  const priced = new Set(pricedListings(group));
  const rows = byModelYear(group);
  return {
    photo: photoOfYears(rows) ?? groupPhoto(group),
    byYear: rows
      .sort((a, b) => b.year - a.year)
      .map(({ year, listings, best }) => {
        const prices = listings.filter(listing => priced.has(listing)).map(listing => listing.priceUsd);
        return { year, n: listings.length, fromUsd: prices.length ? Math.round(Math.min(...prices)) : null, photo: best?.photo ?? null };
      }),
  };
}
