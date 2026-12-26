// From raw adverts to the rows of the container directory, and the typical prices of its pages.
import { textSaysUsd } from "../facebook/currency";
import { buildEquiparListings } from "../equipar/listings";
import { percentile } from "../precios/plausibility";
import { canonicalDepartment } from "../rentals/normalize";
import { publicTitle } from "../publicText";
import { CURRENCY_INFERRED } from "../retail/fbCurrency";
import type { RetailListing } from "../retail/types";
import { CONTENEDOR_CATEGORIES } from "./registry";
import type { ContenedorCategoryKey } from "./registry";
import { flat, isContainerAdvert, isTaken, kindOf, ML_HOME_RENTALS, namesItsPlace, operationOf, readFicha, severalBedrooms } from "./specs";
import type { ContenedorFicha, ContenedorKind, ContenedorListingRow, ContenedorOp, ContenedorSummaryRow } from "./types";

/** Attributes the readers of this directory put on a listing (classes/contenedores/mercadolibre.ts, companies.ts). */
export const ATTR = {
  mlCategory: "ML_CATEGORY",
  area: "AREA",
  bedrooms: "BEDROOMS",
  bathrooms: "BATHROOMS",
  department: "DEPARTMENT",
  neighborhood: "NEIGHBORHOOD",
  fromPrice: "FROM_PRICE",
  plusVat: "PLUS_VAT",
} as const;

/**
 * Dollars. What one of each is asked for at the least and at the most; outside it the number is not a
 * price of that thing. Measured on 26/12/2026: the cheapest shipping box was US$ 1.000, the cheapest
 * finished home US$ 6.900, and Marketplace lures ("Casa contenedor" at US$ 2.700) sit under the floor.
 * Rents are per month.
 */
export const PRICE_RANGE_USD: Readonly<Record<ContenedorKind, Readonly<Record<ContenedorOp, readonly [number, number]>>>> = {
  casa: { venta: [4_500, 400_000], alquiler: [150, 2_000] },
  maritimo: { venta: [700, 9_000], alquiler: [40, 700] },
  refrigerado: { venta: [1_200, 25_000], alquiler: [60, 2_000] },
  modulo: { venta: [2_000, 80_000], alquiler: [80, 2_500] },
};
/** An unfinished home is a real advert under the floor of a finished one. */
const UNFINISHED_HOME_FLOOR_USD = 2_500;

/** No container home on offer is this big: the surface of a card past it is the plot's. */
const PLOT_FROM_M2 = 200;

export interface ClassifiedContainer {
  listing: RetailListing;
  kind: ContenedorKind;
  op: ContenedorOp;
  ficha: ContenedorFicha;
  /** A home for sale whose advert places it somewhere without saying whether the plot is in the price. */
  sited: boolean;
}
export type ContainerDrop = "otra-cosa" | "terminado" | "temporada" | "precio";

const numberAttr = (listing: RetailListing, key: string): number | null => {
  const raw = listing.attributes[key];
  const value = raw === undefined || raw === "" ? NaN : Number(raw);
  return Number.isFinite(value) ? value : null;
};

const inRange = (usd: number, [low, high]: readonly [number, number]): boolean => usd >= low && usd <= high;

/**
 * Kind, operation and currency, decided together because each one settles the others.
 *
 * Marketplace labels every price UYU and containers are sold in dollars: all ~75 cards read on
 * 26/12/2026 said pesos, from "2.500" to "45.000". The shared reader (classes/retail/fbCurrency.ts)
 * only deduces up to 6.000, right for a bike and useless here, so the range of the thing itself decides:
 * a number impossible in pesos and ordinary in dollars is dollars, marked as deduced.
 */
export function classifyContainer(
  listing: RetailListing,
  usdUyu: number,
  description = ""
): ClassifiedContainer | { drop: ContainerDrop } {
  if (!isContainerAdvert(listing.title)) return { drop: "otra-cosa" };
  if (isTaken(listing.title)) return { drop: "terminado" };
  const read = readFicha(listing.title, description);
  const ficha: ContenedorFicha = {
    ...read,
    bedrooms: read.bedrooms ?? (severalBedrooms(listing.title) ? null : numberAttr(listing, ATTR.bedrooms)),
    bathrooms: read.bathrooms ?? numberAttr(listing, ATTR.bathrooms),
  };
  const area = numberAttr(listing, ATTR.area);
  // A property card's surface may be the plot's; past `PLOT_FROM_M2` it is, or there are ten containers.
  if (ficha.m2 === null && area !== null && area >= 6 && area <= PLOT_FROM_M2) ficha.m2 = area;

  const mlCategory = listing.attributes[ATTR.mlCategory] ?? null;
  const named = kindOf(listing.title, ficha.bedrooms);
  const kind = named === "maritimo" && ML_HOME_RENTALS.has(mlCategory ?? "") ? "casa" : named;
  const declaredUsd = listing.currency === "USD" ? listing.price : listing.price / usdUyu;
  const facebookPesos = listing.source === "facebook" && listing.currency === "UYU";
  const said = facebookPesos && textSaysUsd(`${listing.title} ${description}`, listing.price);

  // On Marketplace the number is dollars whatever the label says, so it is the amount that breaks the tie.
  const op = operationOf(listing.title, mlCategory, facebookPesos ? listing.price : declaredUsd);
  if (!op) return { drop: "temporada" };
  const sited =
    kind === "casa" && op === "venta" && ficha.land === null && listing.source !== "store" &&
    ((area !== null && area > PLOT_FROM_M2) || namesItsPlace(listing.title));
  const [low, high] = PRICE_RANGE_USD[kind][op];
  const range = [kind === "casa" && op === "venta" && ficha.unfinished ? UNFINISHED_HOME_FLOOR_USD : low, high] as const;

  if (said) {
    return inRange(listing.price, range) ? { listing: { ...listing, currency: "USD" }, kind, op, ficha, sited } : { drop: "precio" };
  }
  if (inRange(declaredUsd, range)) return { listing, kind, op, ficha, sited };
  if (facebookPesos && inRange(listing.price, range)) {
    return {
      listing: { ...listing, currency: "USD", attributes: { ...listing.attributes, [CURRENCY_INFERRED]: "1" } },
      kind,
      op,
      ficha,
      sited,
    };
  }
  return { drop: "precio" };
}

const categoryOf = (item: ClassifiedContainer): ContenedorCategoryKey =>
  item.kind === "casa" && item.op === "venta" && (item.ficha.land || item.sited) ? "casa-con-terreno" : `${item.kind}-${item.op}`;

/** A seller the source names. Marketplace never does, and a property card without its search result neither. */
const knownSeller = ({ source, sellerKey }: RetailListing): string | null =>
  source === "mercadolibre" && sellerKey !== "ml:unknown" ? sellerKey : null;

/**
 * The same seller posts the same container several times: one title at one price is one offer. Two
 * sellers known to be different are two offers, even with the same words.
 */
function withoutCopies(items: readonly ClassifiedContainer[]): ClassifiedContainer[] {
  const seen = new Map<string, Array<string | null>>();
  return items.filter(({ listing }) => {
    if (listing.source === "store") return true;
    const key = `${flat(listing.title)}|${listing.price}|${listing.currency}`;
    const seller = knownSeller(listing);
    const sellers = seen.get(key) ?? [];
    if (sellers.some((other) => other === null || seller === null || other === seller)) return false;
    seen.set(key, [...sellers, seller]);
    return true;
  });
}

/** What of the seller is public: a company's name and an official shop's, never a person's. */
function publicSeller(listing: RetailListing): Pick<ContenedorListingRow, "title" | "sellerKey" | "sellerName"> {
  if (listing.source === "store" || listing.officialStore) return { title: listing.title, sellerKey: listing.sellerKey, sellerName: listing.sellerName };
  const name = listing.source === "mercadolibre" ? "Mercado Libre" : listing.sellerName;
  return { title: publicTitle(listing.title), sellerKey: listing.source, sellerName: name };
}

export interface ContenedoresBuilt {
  rows: ContenedorListingRow[];
  dropped: Record<ContainerDrop | "repetido" | "banda", number>;
}

export function buildContenedores(
  listings: readonly RetailListing[],
  usdUyu: number,
  descriptions: ReadonlyMap<string, string> = new Map()
): ContenedoresBuilt {
  const dropped: ContenedoresBuilt["dropped"] = { "otra-cosa": 0, terminado: 0, temporada: 0, precio: 0, repetido: 0, banda: 0 };
  const accepted: ClassifiedContainer[] = [];
  for (const listing of listings) {
    const result = classifyContainer(listing, usdUyu, descriptions.get(listing.listingId));
    if ("drop" in result) dropped[result.drop] += 1;
    else accepted.push(result);
  }
  const unique = withoutCopies(accepted);
  dropped.repetido = accepted.length - unique.length;

  const byId = new Map(unique.map((item) => [item.listing.listingId, item]));
  const built = buildEquiparListings({
    listings: unique.map((item) => ({
      ...item.listing,
      // The advert's own word for its state; Mercado Libre files a property as "new" by default.
      condition: item.ficha.state === "usado" ? "used" : "new",
      attributes: { ...item.listing.attributes, CATEGORY_SPEC: categoryOf(item) },
    })),
    usdUyu,
    registry: CONTENEDOR_CATEGORIES,
  });
  dropped.banda = built.rejected;

  const rows = built.rows.map((row): ContenedorListingRow => {
    const { listing, kind, op, ficha, sited } = byId.get(row.listingId)!;
    const department = listing.attributes[ATTR.department] || (listing.location ? canonicalDepartment(listing.location) : "");
    return {
      ...row,
      ...publicSeller(listing),
      ...ficha,
      sited,
      kind,
      op,
      priceUsd: Math.round(row.priceUyu / usdUyu),
      department: department || null,
      neighborhood: listing.attributes[ATTR.neighborhood] || null,
      fromPrice: listing.attributes[ATTR.fromPrice] === "1",
      plusVat: listing.attributes[ATTR.plusVat] === "1" || /(?:\+|\bmas) ?iva\b/.test(flat(listing.title)),
    };
  });
  return { rows, dropped };
}

/** Under this many adverts a typical price describes who happened to publish, not the market. */
export const MIN_SUMMARY_SAMPLE = 5;

const HOME_SIZES: ReadonlyArray<readonly [string, string, number, number]> = [
  ["hasta-20", "Hasta 20 m²", 0, 20],
  ["21-35", "21 a 35 m²", 20, 35],
  ["36-65", "36 a 65 m²", 35, 65],
  ["mas-65", "Más de 65 m²", 65, Infinity],
];

/** A home's surface: what it says, or the boxes it is made of (a 20-foot box is 15 m², a 40-foot one 30). */
export function homeM2(row: Pick<ContenedorListingRow, "m2" | "feet" | "modules">): number | null {
  if (row.m2 !== null) return row.m2;
  if (row.feet !== 20 && row.feet !== 40) return null;
  return (row.feet === 40 ? 30 : 15) * (row.modules ?? 1);
}

/**
 * Typical asking prices, only from rows whose price is a fact of the advert: a deduced currency, a
 * doubted price, a home with its plot (or that may carry it) and an unfinished one stay out.
 */
export function summaryOf(rows: readonly ContenedorListingRow[]): ContenedorSummaryRow[] {
  const out: ContenedorSummaryRow[] = [];
  const usable = rows.filter((row) => !row.suspect && !row.currencyInferred && !row.land && !row.sited && !row.unfinished);
  const add = (
    base: Pick<ContenedorSummaryRow, "kind" | "op" | "dim" | "key" | "label">,
    slice: readonly ContenedorListingRow[]
  ): void => {
    if (slice.length < MIN_SUMMARY_SAMPLE) return;
    const prices = slice.map((row) => row.priceUsd).sort((a, b) => a - b);
    out.push({
      ...base,
      medianUsd: Math.round(percentile(prices, 0.5)),
      p25Usd: Math.round(percentile(prices, 0.25)),
      p75Usd: Math.round(percentile(prices, 0.75)),
      minUsd: Math.round(prices[0]!),
      n: prices.length,
    });
  };
  for (const kind of ["casa", "maritimo", "refrigerado", "modulo"] as const) {
    for (const op of ["venta", "alquiler"] as const) {
      const slice = usable.filter((row) => row.kind === kind && row.op === op);
      add({ kind, op, dim: "total", key: "total", label: "Todos" }, slice);
      if (kind === "casa") {
        for (const [key, label, over, upTo] of HOME_SIZES) {
          add({ kind, op, dim: "tamano", key, label }, slice.filter((row) => {
            const m2 = homeM2(row);
            return m2 !== null && m2 > over && m2 <= upTo;
          }));
        }
        for (const [key, label] of [["0", "Monoambiente"], ["1", "1 dormitorio"], ["2", "2 dormitorios"], ["3", "3 o más dormitorios"]] as const) {
          add({ kind, op, dim: "dormitorios", key, label }, slice.filter((row) => row.bedrooms !== null && Math.min(row.bedrooms, 3) === Number(key)));
        }
      } else {
        for (const feet of [10, 20, 40] as const) {
          add({ kind, op, dim: "tamano", key: String(feet), label: `${feet} pies` }, slice.filter((row) => row.feet === feet));
        }
        if (kind === "maritimo") {
          for (const [key, label] of [["nuevo", "Nuevo o de un solo viaje"], ["usado", "Usado"]] as const) {
            add({ kind, op, dim: "estado", key, label }, slice.filter((row) => row.state === key));
          }
        }
      }
    }
  }
  return out;
}
