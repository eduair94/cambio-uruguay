// What a shop costs in every compared zone, to rent and to buy, and a few real ones of each.
import type { PopulationCell, PopulationUnit } from "../negocios/nichos/population";
import { type PlacedAdvert, shopLocator } from "./place";
import { fitPrices, measurePrices, type PriceError, type PriceModel, priceOf, type PriceZone } from "./priceModel";
import { isShop } from "./shop";
import type { ShopSale } from "./types";

export interface ShopRent {
  /** The path of its own page in /alquileres. */
  key: string;
  title: string;
  department: string;
  name: string | null;
  lat: number | null;
  lng: number | null;
  /** `mvd:<barrio INE>`, if it was already placed. */
  zone: string | null;
  priceUyu: number;
  area: number | null;
  image: string | null;
  /** What the advert says, where the portal gives it. */
  description?: string;
}

/** One advert of a shop in one zone. */
export interface ShopOffer {
  zone: string;
  op: "alquiler" | "venta";
  title: string;
  m2: number;
  /** Pesos a month for a rent, dollars for a sale. */
  price: number;
  /** Against what the zone and the size suggest, in %: −20 asks a fifth less. */
  against: number;
  image: string | null;
  /** The rentals have their own page in the site; the sales open the portal. */
  key?: string;
  url?: string;
}

export interface ShopPrices {
  curve: [number, number];
  error: PriceError;
}
export interface ShopMarket {
  rent: ShopPrices;
  /** null until enough shops for sale were read. */
  sale: ShopPrices | null;
  /** By zone: the price per m² of a 50 m² shop and with how many adverts of its own. */
  zones: Map<string, { rent: { perM2: number; sample: number }; sale: { perM2: number; sample: number } | null }>;
  offers: ShopOffer[];
}

/** Pesos a month and dollars per m². Outside it there is a filler, a deposit or a price in the other currency. */
const RENT_M2 = [60, 6_000] as const, SALE_M2 = [150, 9_000] as const;
/** Under half of what it should ask it is hardly a shop to open tomorrow; over double, not an example. */
const SHOWN = [0.5, 2] as const;
/** The sizes a reader compares, and how many of each. */
const SIZES = [30, 60, 120, 400] as const, PER_SIZE = 4;

/** With fewer, one odd shop would move the price of a city. */
const SALES_MIN = 300;

type Point = { lat: number; lng: number };
type Priced = { zone: string; m2: number; price: number; at: Point | null; text: string; offer: Pick<ShopOffer, "title" | "image" | "key" | "url"> };
interface MarketInput {
  rents: readonly ShopRent[];
  sales: readonly ShopSale[];
  population: { units: readonly PopulationUnit[]; cells: readonly PopulationCell[] };
  zones: readonly PriceZone[];
}
const inside = (value: number, [low, high]: readonly [number, number]): boolean => value >= low && value <= high;

function shown(op: ShopOffer["op"], shops: readonly Priced[], model: PriceModel): ShopOffer[] {
  const taken = new Map<string, number>(), seen = new Set<string>();
  return shops
    .map((shop) => ({ ...shop, ratio: shop.price / priceOf(model, shop.zone, shop.m2)! }))
    .filter(({ m2, ratio }) => m2 >= 10 && m2 <= SIZES[SIZES.length - 1]! && inside(ratio, SHOWN))
    .sort((a, b) => a.ratio - b.ratio)
    .flatMap(({ zone, m2, price, ratio, offer }) => {
      const size = `${zone} ${SIZES.findIndex((most) => m2 <= most)}`, twin = `${zone} ${m2} ${price}`;
      if (seen.has(twin) || (taken.get(size) ?? 0) >= PER_SIZE) return [];
      seen.add(twin);
      taken.set(size, (taken.get(size) ?? 0) + 1);
      return [{ zone, op, ...offer, m2: Math.round(m2), price: Math.round(price), against: Math.round(100 * (ratio - 1)) }];
    });
}

/** The shops of a compared zone, with a price that can be a shop's. */
function shopsOf({ rents, sales, population, zones }: MarketInput): { toRent: Priced[]; toBuy: Priced[] } {
  const compared = new Set(zones.map(({ id }) => id));
  const placedRents = rents.map((row) => ({ row, at: { department: row.department, name: row.name, point: row.lat === null || row.lng === null ? null : { lat: row.lat, lng: row.lng }, official: row.zone } satisfies PlacedAdvert }));
  const locate = shopLocator(population, placedRents.map(({ at }) => at));
  const priced = (zone: string | null, m2: number | null, price: number, range: readonly [number, number], rest: Pick<Priced, "at" | "text" | "offer">): Priced[] =>
    zone && compared.has(zone) && m2 && inside(price / m2, range) && isShop(rest.offer.title) ? [{ zone, m2, price, ...rest }] : [];
  return {
    toRent: placedRents.flatMap(({ row, at }) => priced(locate(at), row.area, row.priceUyu, RENT_M2, { at: at.point, text: row.description ?? "", offer: { title: row.title, image: row.image, key: row.key } })),
    toBuy: sales.flatMap((row) => priced(locate({ department: row.department, name: row.place || null, point: row.geo }), row.m2, row.priceUsd, SALE_M2, { at: row.geo, text: "", offer: { title: row.title, image: row.image, url: row.url } })),
  };
}
const modelsOf = ({ toRent, toBuy }: ReturnType<typeof shopsOf>, zones: readonly PriceZone[]) => ({ rent: fitPrices(toRent, zones), sale: toBuy.length >= SALES_MIN ? fitPrices(toBuy, zones) : null });

/** A shop with its own point on the map. */
export interface PlacedShop extends ShopOffer, Point {
  text: string;
}
/** Every shop a reader could visit, without the ones asking a price no shop asks. The cheapest for its size and zone goes first. */
export function placedShops(input: MarketInput): PlacedShop[] {
  const shops = shopsOf(input), { rent, sale } = modelsOf(shops, input.zones), seen = new Set<string>();
  const list = (op: ShopOffer["op"], rows: readonly Priced[], model: PriceModel | null): PlacedShop[] =>
    !model ? [] : rows.flatMap(({ zone, m2, price, at, text, offer }) => {
      const ratio = price / priceOf(model, zone, m2)!, twin = `${op} ${zone} ${m2} ${price}`;
      if (!at || !inside(ratio, SHOWN) || seen.has(twin)) return [];
      seen.add(twin);
      return [{ zone, op, ...offer, m2: Math.round(m2), price: Math.round(price), against: Math.round(100 * (ratio - 1)), ...at, text }];
    });
  return [...list("alquiler", shops.toRent, rent), ...list("venta", shops.toBuy, sale)].sort((a, b) => a.against - b.against);
}

export function buildShopMarket(input: MarketInput): ShopMarket {
  const { zones } = input, shops = shopsOf(input), { toRent, toBuy } = shops, { rent, sale } = modelsOf(shops, zones);
  const rounded = (model: PriceModel, zone: string) => { const { perM2, sample } = model.zones.get(zone)!; return { perM2: Math.round(perM2), sample }; };
  return {
    rent: { curve: rent.curve, error: measurePrices(toRent, zones) },
    sale: sale && { curve: sale.curve, error: measurePrices(toBuy, zones) },
    zones: new Map(zones.map(({ id }) => [id, { rent: rounded(rent, id), sale: sale && rounded(sale, id) }])),
    offers: [...shown("alquiler", toRent, rent), ...(sale ? shown("venta", toBuy, sale) : [])],
  };
}
