// What a shop asks per square metre in each zone, by its size: for rents and for sales alike.
//
// Two things move the price of a square metre: the zone and the size (a big shop is cheaper by the metre). The effect of
// the size is learnt INSIDE each zone, so a zone of big shops is not taken for a cheap one. The level of a zone is the
// average of its adverts, pulled towards its neighbours when it has few: with one advert it is mostly theirs, with
// thirty it is its own. `measure` hides one advert in eight and predicts it: that is the error the page publishes.
import { kmBetween, type Point } from "../negocios/nichos/near";

export interface PricedShop {
  zone: string;
  m2: number;
  /** Of the whole shop, in the currency of the model. */
  price: number;
}
export interface PriceZone extends Point {
  id: string;
  kind: "barrio" | "ciudad";
}

/** Shops of this size teach the model; it does not answer for others. */
export const MODEL_M2 = [12, 600] as const;
/** The size a zone's level is given for. */
export const REFERENCE_M2 = 50;
/** How many adverts weigh as much as the neighbours, and the neighbours as much as the country. */
const OWN = 3, COUNTRY = 3;
/** How far a neighbour teaches: barrios change in a few streets, towns in a few leagues. */
const REACH_KM = { barrio: 2.5, ciudad: 25 } as const;
/** An advert three times over or under what its zone and size say is another thing or a typo. */
const OUTLIER = 1.1;
const FOLDS = 8;

export interface PriceModel {
  /** Slope and bend of the logarithm of the price per m² with the logarithm of the size. */
  curve: [number, number];
  /** Price per m² of a `REFERENCE_M2` shop. */
  zones: Map<string, { perM2: number; sample: number }>;
}
export interface PriceError {
  sample: number;
  /** Half of the adverts are closer than this to what the model says, in %. */
  typical: number;
  /** Eight adverts in ten ask between these two multiples of what the model says. */
  low: number;
  high: number;
}

const sizeOf = (m2: number): number => Math.log(m2 / REFERENCE_M2);
const mean = <T>(items: readonly T[], of: (item: T) => number): number => items.reduce((sum, item) => sum + of(item), 0) / items.length;
const at = (sorted: readonly number[], share: number): number => sorted[Math.round(share * (sorted.length - 1))]!;

type Row = { zone: string; size: number; y: number };
const group = (rows: readonly Row[]): Map<string, Row[]> => {
  const groups = new Map<string, Row[]>();
  for (const row of rows) {
    const known = groups.get(row.zone);
    if (known) known.push(row);
    else groups.set(row.zone, [row]);
  }
  return groups;
};

/** The effect of the size inside the zones: least squares over what each advert differs from its zone. */
function slope(groups: Map<string, Row[]>): [number, number] {
  let xx = 0, xz = 0, zz = 0, xy = 0, zy = 0;
  for (const rows of groups.values()) {
    const x0 = mean(rows, ({ size }) => size), z0 = mean(rows, ({ size }) => size * size), y0 = mean(rows, ({ y }) => y);
    for (const { size, y } of rows) {
      const x = size - x0, z = size * size - z0;
      xx += x * x; xz += x * z; zz += z * z; xy += x * (y - y0); zy += z * (y - y0);
    }
  }
  const area = xx * zz - xz * xz;
  return area > 1e-9 ? [(xy * zz - zy * xz) / area, (xx * zy - xz * xy) / area] : [0, 0];
}

const bend = ([first, second]: readonly [number, number], size: number): number => first * size + second * size * size;

function fit(all: readonly Row[], zones: readonly PriceZone[]): { curve: [number, number]; level: Map<string, { value: number; sample: number }> } {
  let rows = all;
  for (let pass = 0; ; pass++) {
    const groups = group(rows), curve = slope(groups);
    const own = new Map([...groups].map(([zone, list]) => [zone, { value: mean(list, ({ size, y }) => y - bend(curve, size)), sample: list.length }]));
    const country = mean(rows, ({ size, y }) => y - bend(curve, size));
    const level = new Map(zones.map((zone) => {
      let weight = COUNTRY, total = COUNTRY * country;
      for (const other of zones) {
        const known = other === zone ? undefined : own.get(other.id);
        if (!known) continue;
        const near = known.sample * Math.exp(-kmBetween(zone, other) / REACH_KM[zone.kind]);
        weight += near; total += near * known.value;
      }
      const { value, sample } = own.get(zone.id) ?? { value: 0, sample: 0 };
      return [zone.id, { value: (sample * value + (OWN * total) / weight) / (sample + OWN), sample }];
    }));
    if (pass === 2) return { curve, level };
    rows = all.filter(({ zone, size, y }) => Math.abs(y - level.get(zone)!.value - bend(curve, size)) < OUTLIER);
  }
}

/** Equal adverts (one shop in two portals, twenty equal units of one building) count once. */
function rowsOf(shops: readonly PricedShop[], zones: readonly PriceZone[]): Row[] {
  const known = new Set(zones.map(({ id }) => id)), seen = new Set<string>();
  return shops.flatMap(({ zone, m2, price }) => {
    const key = `${zone} ${m2} ${price}`;
    if (!known.has(zone) || m2 < MODEL_M2[0] || m2 > MODEL_M2[1] || price <= 0 || seen.has(key)) return [];
    seen.add(key);
    return [{ zone, size: sizeOf(m2), y: Math.log(price / m2) }];
  });
}

export function fitPrices(shops: readonly PricedShop[], zones: readonly PriceZone[]): PriceModel {
  const rows = rowsOf(shops, zones);
  if (rows.length < 100) throw new Error(`sólo ${rows.length} locales con precio y superficie: no alcanza para estimar`);
  const { curve, level } = fit(rows, zones);
  return { curve, zones: new Map([...level].map(([zone, { value, sample }]) => [zone, { perM2: Math.exp(value), sample }])) };
}

/** null for a zone the model does not know. */
export function priceOf(model: PriceModel, zone: string, m2: number): number | null {
  const level = model.zones.get(zone);
  return level ? level.perM2 * Math.exp(bend(model.curve, sizeOf(m2))) * m2 : null;
}

/** Predicts every advert without having seen it. */
export function measurePrices(shops: readonly PricedShop[], zones: readonly PriceZone[]): PriceError {
  const rows = rowsOf(shops, zones), misses: number[] = [];
  for (let fold = 0; fold < FOLDS; fold++) {
    const { curve, level } = fit(rows.filter((_, i) => i % FOLDS !== fold), zones);
    rows.forEach(({ zone, size, y }, i) => {
      if (i % FOLDS === fold) misses.push(Math.exp(y - level.get(zone)!.value - bend(curve, size)));
    });
  }
  misses.sort((a, b) => a - b);
  const typical = misses.map((ratio) => Math.abs(ratio - 1)).sort((a, b) => a - b);
  return { sample: rows.length, typical: Math.round(100 * at(typical, 0.5)), low: Math.round(100 * at(misses, 0.1)) / 100, high: Math.round(100 * at(misses, 0.9)) / 100 };
}
