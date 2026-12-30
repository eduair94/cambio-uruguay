// Shops for sale: from the portals' adverts to one row per shop with its price and its surface.
import { depositoFigures } from "../depositos/build";
import type { DepositoReading, DepositoSource } from "../depositos/types";
import type { PropertyLists } from "../depositos/sources/shared";
import { flatten } from "../rentals/normalize";
import { isShop } from "./shop";
import type { ShopSale } from "./types";

export const SHOP_SALE_LISTS: PropertyLists = {
  ops: ["venta"],
  // The national list of the portal stops before its end: by department it is read whole.
  infocasas: { path: "locales-comerciales", type: "local comercial", byDepartment: true },
  casasweb: { paths: ["locales-comerciales"], types: ["local comercial"], details: false },
  mercadolibre: [{ id: "MLU1483", op: "venta" }],
};

/** The best described first: it is the one that stays when two portals show the same shop. */
const DETAIL: Readonly<Record<DepositoSource, number>> = { infocasas: 0, casasweb: 1, mercadolibre: 2 };

/** Without a price or a surface an advert says nothing about what a square metre is worth. */
export function buildShopSales(readings: readonly DepositoReading[], usdUyu: number): ShopSale[] {
  const kept = new Map<string, ShopSale[]>();
  for (const reading of [...readings].sort((a, b) => DETAIL[a.source] - DETAIL[b.source] || a.id.localeCompare(b.id))) {
    if (!isShop(reading.title)) continue;
    const { priceUsd, m2, perM2 } = depositoFigures(reading, "deposito", usdUyu);
    if (priceUsd === null || m2 === null || perM2) continue;
    // One shop in two portals has the same price and the same surface; two in one building can, too: then the place decides.
    const key = `${reading.department}|${priceUsd}|${Math.round(m2)}`, twins = kept.get(key) ?? [];
    if (twins.some((twin) => twin.source !== reading.source || flatten(twin.title) === flatten(reading.title))) continue;
    kept.set(key, [...twins, {
      id: reading.id, source: reading.source, url: reading.url, title: reading.title, priceUsd, m2: Math.round(m2),
      department: reading.department, place: reading.place, geo: reading.geo ?? null, image: reading.images[0] ?? null,
    }]);
  }
  return [...kept.values()].flat();
}
