// Los locales en alquiler y en venta, mirados como lugar para abrir uno de comida: qué hay alrededor de cada uno, cuánto ayuda
// esa cuadra a cada tipo y qué dice el aviso de la cocina. Lo publica `currency-negocios-nichos` (`foodpremises`, un documento)
// y lo lee /donde-abrir-un-restaurante-uruguay, que le pone la plata: app/server/utils/negocioLocales.ts.
// Espejo de los tipos: app/utils/negocioLocales.ts.
import { foodNotes } from "../../locales/kitchen";
import { placedShops, type ShopOffer, type ShopRent } from "../../locales/offers";
import type { ShopSale } from "../../locales/types";
import { RUBROS } from "../rubros";
import type { NicheDirectory } from "./build";
import { kmBetween, nearby, type Point } from "./near";
import type { PopulationCell, PopulationUnit } from "./population";
import type { NicheZone } from "./types";
import { buildLocationModel, type FoodPlace, type LocationCheck, type LocationModel, type Surroundings } from "./ubicacion";

export interface FoodPremise extends ShopOffer, Point {
  id: string;
  around: Surroundings;
  /** Locales de comida de cualquier tipo a 300 m. */
  food: number;
  /** Del mismo tipo a 800 m, en el orden de `rubros`. */
  rivals: number[];
  /** Cuánto ayuda la cuadra a cada tipo, en el orden de `rubros`: ver `LocationModel.demand`. */
  demand: (number | null)[];
  /** `hecha`: ya fue de comida o tiene la cocina. `apta`: el aviso dice que sirve. */
  kitchen: "hecha" | "apta" | null;
  /** Se paga una llave además del alquiler. */
  keyMoney?: true;
}
export interface FoodPremisesSnapshot {
  key: string;
  generatedAt: string;
  rubros: string[];
  spread: number;
  check: LocationModel["check"];
  /** Los que no se publican: el aviso no acepta comida, o están adentro de una galería o en un piso. */
  excluded: { forbidden: number; indoors: number };
  premises: FoodPremise[];
}

const FOOD_KM = 0.3;
const RIVAL_KM = 0.8;
/** Un local de la ruta toma el ingreso de la zona más cercana. */
const INCOME_KM = 30;
/** Más chico no entra una cocina con su mostrador; más grande es otro negocio. */
const M2 = [15, 600] as const;
/** El mismo tamaño a esta distancia es el mismo local, publicado por dos inmobiliarias. */
const TWIN_KM = 0.08;
/** Con menos tipos leídos, la página diría «el mejor es» entre dos. */
const LEAST_KINDS = 5;
/** Con menos no se aprende qué lugar es bueno. */
const LEAST_PLACES = 1_500;

const FOOD: ReadonlySet<string> = new Set(RUBROS.filter(({ food }) => food).map(({ key }) => key));
const round = (value: number, digits: number): number => Number(value.toFixed(digits));
const checked = ({ places, ratio, r2 }: LocationCheck): LocationCheck => ({ places, ratio: round(ratio, 1), r2: round(r2, 2) });

/** null mientras no se hayan leído bastantes locales de comida. */
export function buildFoodPremises({ directories, population, rents, sales, zones, now }: {
  directories: readonly NicheDirectory[];
  population: { units: readonly PopulationUnit[]; cells: readonly PopulationCell[] };
  rents: readonly ShopRent[];
  sales: readonly ShopSale[];
  zones: readonly NicheZone[];
  now: Date;
}): FoodPremisesSnapshot | null {
  const centers = nearby(zones);
  const incomeAt = (point: Point): number => centers.nearest(point, INCOME_KM)?.item.income ?? 100;
  const kinds = directories.filter(({ key }) => FOOD.has(key));
  const places = kinds.flatMap(({ key, entries }) => entries.map((entry): FoodPlace => ({ rubro: key, lat: entry.lat, lng: entry.lng, reviews: entry.reviews ?? 0, income: incomeAt(entry) })));
  if (kinds.length < LEAST_KINDS || places.length < LEAST_PLACES) return null;

  const unique = (chosen: readonly NicheDirectory[]): Point[] => [...new Map(chosen.flatMap(({ entries }) => entries.map(({ placeId, lat, lng }) => [placeId, { lat, lng }] as const))).values()];
  const model = buildLocationModel({ places, shops: unique(directories.filter(({ key }) => !FOOD.has(key))), homes: population.cells });
  const food = nearby(unique(kinds)), sameKind = kinds.map(({ entries }) => nearby(entries));

  const excluded = { forbidden: 0, indoors: 0 };
  const kept = new Map<string, Point[]>();
  const premises = placedShops({ rents, sales, population, zones }).flatMap(({ text, ...shop }): FoodPremise[] => {
    if (shop.m2 < M2[0] || shop.m2 > M2[1]) return [];
    const { kitchen, key, indoors } = foodNotes(shop.title, text);
    if (kitchen === "no") excluded.forbidden++;
    else if (indoors) excluded.indoors++;
    if (kitchen === "no" || indoors) return [];
    // Vienen del más conveniente al menos: queda el que pide menos.
    const size = `${shop.op} ${shop.m2}`, same = kept.get(size) ?? [];
    if (same.some(other => kmBetween(other, shop) <= TWIN_KM)) return [];
    kept.set(size, [...same, shop]);
    const demandOf = model.demand(shop);
    return [{
      ...shop,
      id: idOf(shop),
      lat: round(shop.lat, 5),
      lng: round(shop.lng, 5),
      around: model.around(shop),
      food: food.within(shop, FOOD_KM).length,
      rivals: sameKind.map(one => one.within(shop, RIVAL_KM).length),
      demand: kinds.map(({ key: rubro }) => {
        const demand = demandOf(rubro);
        return demand === null ? null : round(demand, 2);
      }),
      kitchen,
      ...(key ? { keyMoney: true as const } : {}),
    }];
  });
  return {
    key: "uy",
    generatedAt: now.toISOString(),
    rubros: kinds.map(({ key }) => key),
    spread: round(model.spread, 3),
    check: { metro: checked(model.check.metro), interior: checked(model.check.interior) },
    excluded,
    premises,
  };
}

/** Corto y estable mientras el aviso siga publicado, para compartir un local. */
function idOf({ op, key, url }: Pick<ShopOffer, "op" | "key" | "url">): string {
  let hash = 5381;
  for (const letter of `${op} ${key ?? url}`) hash = (Math.imul(hash, 33) ^ letter.charCodeAt(0)) >>> 0;
  return `${op[0]}${hash.toString(36)}`;
}
