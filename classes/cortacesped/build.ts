// From the shared equipar rows to the cortacésped directory rows and the price summary.
import type { EquiparListingRow } from "../equipar/listings";
import { bandOf, MIN_USED_BAND_SAMPLE } from "../equipar/bands";
import { canonicalDepartment } from "../rentals/normalize";
import type { RetailListing } from "../retail/types";
import { cortacespedBrand, parseCortacespedFicha } from "./specs";
import { norm } from "../equipar/classify";
import type { CortacespedKind, CortacespedListingRow, CortacespedSummaryRow } from "./types";

const KIND_BY_CATEGORY: Readonly<Record<string, CortacespedKind>> = {
  "robot-cortacesped": "robot",
  "tractor-cortacesped": "tractor",
  "cortadora-cesped": "cortadora",
};

/**
 * The least a whole working machine of each kind is asked for, in dollars, new or used. Below it the
 * row is a part, a toy or a typo whatever the title says: the parts veto (registry.ts) catches the
 * vocabulary, this catches what slips past it ("Corta Césped Briggs Stratton" at $ 500 is a piece of
 * one). Measured on the first dry-run (4/12/2026): the cheapest real used petrol mower asked US$ 87,
 * the cheapest real used ride-on several hundred; the floors sit well under both.
 */
export const CORTACESPED_FLOOR_USD = Object.freeze({
  tractor: 500,
  robot: 150,
  nafta: 60,
  bateria: 40,
  electrica: 30,
  manual: 20,
  unknown: 45,
});

export function cortacespedBelowFloor(row: Pick<CortacespedListingRow, "kind" | "motor" | "priceUsd">): boolean {
  const floor =
    row.kind === "cortadora" ? CORTACESPED_FLOOR_USD[row.motor ?? "unknown"] : CORTACESPED_FLOOR_USD[row.kind];
  return row.priceUsd < floor;
}

export const kindOfCategory =(category: string): CortacespedKind | null => KIND_BY_CATEGORY[category] ?? null;

/**
 * The text a row's ficha is read from: its title, plus the description a storefront or Sodimac's
 * highlights carry. Marketplace and MercadoLibre search results have no description.
 */
export function descriptionsById(listings: readonly RetailListing[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const listing of listings) {
    const description = listing.attributes?.DESCRIPTION;
    if (description) out.set(listing.listingId, description.slice(0, 2_000));
  }
  return out;
}

export function enrichCortacespedRow(
  row: EquiparListingRow,
  usdUyu: number,
  description = ""
): CortacespedListingRow | null {
  const kind = kindOfCategory(row.category);
  if (!kind) return null;
  const ficha = parseCortacespedFicha(row.title, description);
  // A robot always runs on a battery; a riding mower with no motor word is a petrol one (the
  // battery riders say so, and none is manual or corded).
  const motor = kind === "robot" ? "bateria" : kind === "tractor" ? (ficha.motor === "bateria" ? "bateria" : "nafta") : ficha.motor;
  const brand = cortacespedBrand(row.brand, row.title);
  const department = row.location ? canonicalDepartment(row.location) || null : null;
  const discountPct =
    row.listPrice && row.listPrice > row.price ? Math.round((1 - row.price / row.listPrice) * 100) : null;
  const enriched: CortacespedListingRow = {
    ...row,
    brand,
    brandKey: norm(brand),
    kind,
    ...ficha,
    motor,
    department,
    priceUsd: usdUyu > 0 ? Math.round(row.priceUyu / usdUyu) : 0,
    discountPct: discountPct && discountPct >= 3 && discountPct <= 80 ? discountPct : null,
  };
  return cortacespedBelowFloor(enriched) ? null : enriched;
}

/**
 * The typical price of each kind and motor, from the rows the page PUBLISHES (after the parts veto,
 * the band and the price floor), in registry order. Not from the catalog bands: those are computed
 * before the floor, so a part that slipped the vocabulary would still sit in "what a used petrol
 * mower costs". New and used are never pooled (classes/equipar/bands.ts).
 */
export function summaryOf(rows: readonly CortacespedListingRow[]): CortacespedSummaryRow[] {
  const groups = new Map<string, CortacespedListingRow[]>();
  for (const row of rows) {
    // A deduced currency never counts toward a price band (classes/retail/fbCurrency.ts).
    if (row.suspect || row.currencyInferred) continue;
    const key = `${row.kind}|${row.variant}`;
    const list = groups.get(key);
    if (list) list.push(row);
    else groups.set(key, [row]);
  }
  const out: Array<CortacespedSummaryRow & { order: number }> = [];
  for (const list of groups.values()) {
    const first = list[0]!;
    const newBand = bandOf(list.filter((row) => row.condition === "new").map((row) => row.priceUyu));
    const usedBand = bandOf(
      list.filter((row) => row.condition === "used").map((row) => row.priceUyu),
      MIN_USED_BAND_SAMPLE
    );
    if (!newBand && !usedBand) continue;
    out.push({
      order: first.rank * 100 + first.variantRank,
      kind: first.kind,
      variant: first.variant,
      label: first.variantLabel,
      newMedianUyu: newBand?.median ?? null,
      newP25Uyu: newBand?.p25 ?? null,
      newP75Uyu: newBand?.p75 ?? null,
      newN: newBand?.n ?? 0,
      usedMedianUyu: usedBand?.median ?? null,
      usedP25Uyu: usedBand?.p25 ?? null,
      usedP75Uyu: usedBand?.p75 ?? null,
      usedN: usedBand?.n ?? 0,
    });
  }
  return out.sort((a, b) => a.order - b.order).map(({ order: _order, ...row }) => row);
}
