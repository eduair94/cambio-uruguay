// From the shared equipar rows to the rows of the technology directories.
import { bandOf, MIN_USED_BAND_SAMPLE } from "../equipar/bands";
import { categoryFor, norm } from "../equipar/classify";
import type { EquiparListingRow } from "../equipar/listings";
import { currencyInferred } from "../retail/fbCurrency";
import type { RetailListing } from "../retail/types";
import { TECNOLOGIA_CATEGORIES } from "./registry";
import { canonicalDepartment } from "../rentals/normalize";
import { tecnologiaBrand, tecnologiaModel, tecnologiaSpecs } from "./models";
import type { TecnologiaListingRow, TecnologiaSummaryRow } from "./types";

/**
 * The least a whole working machine is asked for, in dollars, new or used, by category and variant.
 * Below it the row is a game, a strap, a part or a joke price, whatever its title says: the words of
 * registry.ts catch the vocabulary and this catches what slips past it («PS5 God of War» at US$ 40).
 * Set under the cheapest real machine of each kind found on 28/12/2026.
 */
export const TECNOLOGIA_FLOOR_USD: Readonly<Record<string, Readonly<Record<string, number>>>> = {
  consola: {
    ps5: 230,
    ps4: 75,
    ps3: 35,
    ps2: 25,
    psp: 25,
    "xbox-series": 120,
    "xbox-one": 60,
    "xbox-360": 30,
    "switch-2": 280,
    switch: 75,
    wii: 25,
    "nintendo-ds": 30,
    "pc-portatil": 200,
    retro: 25,
    otra: 30,
  },
  tablet: { ipad: 40, "galaxy-tab": 25, otras: 20 },
  monitor: { oficina: 10, gamer: 40, ultraancho: 80 },
  smartwatch: { "apple-watch": 40, "galaxy-watch": 25, garmin: 35, otros: 10 },
  ereader: { kindle: 25, kobo: 35, otros: 35 },
  proyector: { mini: 15, proyector: 30 },
  cuatriciclo: { infantil: 300, cuatriciclo: 200, utv: 1500 },
};

/**
 * A quad has no safe guess: next to machines of US$ 9.000 every price of a toy or a tyre in pesos reads as
 * dollars, so an advert whose currency was deduced from the amount stays out. Nor does a shop sell them:
 * what a shop catalogue brings here is something else. They leave before the price bands, which they would bend.
 */
export function withoutQuadGuesses(listings: readonly RetailListing[]): RetailListing[] {
  const isQuad = (listing: RetailListing): boolean =>
    (listing.attributes?.CATEGORY_SPEC || categoryFor(listing.title, "", TECNOLOGIA_CATEGORIES)?.key) === "cuatriciclo";
  return listings.filter((listing) => !((listing.source === "store" || currencyInferred(listing)) && isQuad(listing)));
}

export function belowTecnologiaFloor(row: Pick<EquiparListingRow, "category" | "variant" | "priceUyu">, usdUyu: number): boolean {
  const floor = TECNOLOGIA_FLOOR_USD[row.category]?.[row.variant];
  return floor !== undefined && row.priceUyu / usdUyu < floor;
}

/** A machine of 300 cc or more: the cheapest real one asked US$ 6.500 on 29/12/2026. */
const BIG_QUAD = { cc: 300, floorUsd: 2000 } as const;
/**
 * «CF MOTO 850» at «$ 11.800» is dollars Facebook filed as pesos. The amount is above what
 * classes/retail/fbCurrency.ts reads as dollars, so the row is kept out of the list, not corrected.
 */
const dollarsReadAsPesos = (row: EquiparListingRow, cc: number | null | undefined, usdUyu: number): boolean =>
  row.category === "cuatriciclo" && row.currency === "UYU" && (cc ?? 0) >= BIG_QUAD.cc && row.priceUyu / usdUyu < BIG_QUAD.floorUsd;

/** The row with its model, its brand and what its title says; null under the price floor. */
export function enrichTecnologiaRow(row: EquiparListingRow, usdUyu: number): TecnologiaListingRow | null {
  if (belowTecnologiaFloor(row, usdUyu)) return null;
  const model = tecnologiaModel(row.category, row.title);
  // Mercado Libre's card brings no brand and a shop often declares itself: the model settles it.
  const brand = model?.brand ?? tecnologiaBrand(row.category, row.title) ?? (row.brandKey === norm(row.sellerName) ? "" : row.brand);
  const specs = tecnologiaSpecs(row.category, row.title);
  const discount = row.listPrice && row.listPrice > row.price ? Math.round((1 - row.price / row.listPrice) * 100) : 0;
  return {
    ...row,
    brand,
    brandKey: norm(brand),
    model: model?.key ?? "",
    modelLabel: model?.label ?? "",
    specs,
    suspect: row.suspect || dollarsReadAsPesos(row, specs?.cc, usdUyu),
    department: row.location ? canonicalDepartment(row.location) || null : null,
    discountPct: discount >= 3 && discount <= 80 ? discount : null,
  };
}

/** What each kind usually asks, from the published rows. A price read by deduction is no evidence of one. */
export function summaryOf(rows: ReadonlyArray<Omit<EquiparListingRow, "specs">>): TecnologiaSummaryRow[] {
  const priced = rows.filter((row) => !row.suspect && !row.currencyInferred);
  return TECNOLOGIA_CATEGORIES.flatMap((category) =>
    category.variants.flatMap((variant) => {
      const prices = (condition: "new" | "used") =>
        priced
          .filter((row) => row.category === category.key && row.variant === variant.key && row.condition === condition)
          .map((row) => row.priceUyu);
      const [asNew, asUsed] = [prices("new"), prices("used")];
      const [newBand, usedBand] = [bandOf(asNew, MIN_USED_BAND_SAMPLE), bandOf(asUsed, MIN_USED_BAND_SAMPLE)];
      if (!newBand && !usedBand) return [];
      return {
        category: category.key,
        variant: variant.key,
        label: variant.label,
        newMedianUyu: newBand?.median ?? null,
        newN: asNew.length,
        usedMedianUyu: usedBand?.median ?? null,
        usedN: asUsed.length,
      };
    })
  );
}

export const countsOf = (rows: ReadonlyArray<Omit<EquiparListingRow, "specs">>): Record<string, number> =>
  Object.fromEntries(
    TECNOLOGIA_CATEGORIES.map(({ key }) => [key, rows.filter((row) => row.category === key && !row.suspect).length])
  );
