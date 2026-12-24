// Los autos 0 km: la lista que publica /autos-0km-uruguay y el precio nuevo contra el que se muestra
// cada usado. Va aparte de los usados a propósito: un 0 km en la misma lista entraría en cohortes,
// oportunidades, informe y velocidad de venta, que miden otro mercado.
//
// Reglas del precio 0 km (medidas sobre el barrido completo, ver docs/app/AUTOS.md, «Autos 0 km»):
// - un precio por vendedor: una concesionaria publica el mismo auto quince veces;
// - no cuentan los avisos cuyo precio puede ser una entrega ni los que quedan muy por debajo de la
//   mediana de su modelo («Entrega US$ 5.990 y cuotas» se publica como precio);
// - primero la misma versión; si no hay, el 0 km más barato de su modelo, y sólo si lo respaldan la
//   tienda oficial u otro vendedor con un precio parecido: un solo aviso barato no fija un «desde»;
// - un eléctrico nunca se compara con uno a combustión aunque el modelo se llame igual.
import { EXCLUDING_FLAGS } from "./normalize";
import { CAR_CATALOG_FRESH_DAYS, publicCarListing } from "./project";
import type {
  PublicCarListing, PublicCarMarketSnapshot, PublicCarNewCatalogMeta, PublicCarNewModel, PublicCarNewPrice,
} from "./publicTypes";
import { quantile } from "./stats";
import type { CarListing } from "./types";

export const NEW_CAR_POLICY = {
  /** Debajo de esta parte de la mediana de su modelo, el número no es el precio del auto. */
  minimumOfMedian: 0.5,
  /** Con menos vendedores que éstos no hay mediana que sirva de vara. */
  medianSellers: 3,
  /** Otro vendedor respalda un «desde» si pide a lo sumo este tanto más. */
  supportGap: 0.15,
  /**
   * Un usado que pide bastante más que el 0 km más barato es otra versión o un precio mal cargado: la
   * diferencia no describe a ninguno de los dos.
   */
  maximumOver: 0.5,
  /** Ningún 0 km se vende por menos; con pocos vendedores es la única vara. */
  minimumUsd: 7_000,
  /** El «usado de pocos años» de la tabla de modelos: entre dos y cuatro años menos que el 0 km. */
  usedAge: { from: 2, target: 3, to: 4 },
} as const;

const round3 = (value: number): number => Math.round(value * 1000) / 1000;
const electric = (listing: Pick<CarListing, "fuel">): boolean => listing.fuel === "electrico";
const sellerOf = (listing: CarListing): string => listing.sellerId ?? listing.key;

function groupBy<T>(items: readonly T[], keyOf: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const name = keyOf(item);
    const group = groups.get(name);
    if (group) group.push(item);
    else groups.set(name, [item]);
  }
  return groups;
}

/**
 * Un aviso por auto ofrecido: la misma concesionaria repite el mismo modelo, versión y precio en
 * varios avisos (uno por color o por sucursal). Queda el visto más recientemente, con la primera
 * fecha en que se vio cualquiera de ellos.
 */
export function foldNewCarCopies(listings: readonly CarListing[]): CarListing[] {
  const offers = groupBy(listings, listing => [
    sellerOf(listing), listing.marketSlug, listing.year, listing.trim, listing.engine, listing.transmission, listing.fuel,
    listing.price, listing.currency,
  ].join("|"));
  return [...offers.values()].map(copies => {
    const newest = [...copies].sort((a, b) => b.lastSeen.localeCompare(a.lastSeen) || a.key.localeCompare(b.key))[0]!;
    const firstSeen = copies.reduce((first, copy) => (copy.firstSeen < first ? copy.firstSeen : first), newest.firstSeen);
    return { ...newest, firstSeen };
  });
}

/** El precio más bajo de cada vendedor. */
function cheapestPerSeller(listings: readonly CarListing[]): CarListing[] {
  return [...groupBy(listings, sellerOf).values()]
    .map(own => own.reduce((best, listing) => (listing.priceUsd < best.priceUsd ? listing : best)))
    .sort((a, b) => a.priceUsd - b.priceUsd);
}

/**
 * Los avisos cuyo número es el precio del auto. Una entrega publicada como precio no lleva siempre
 * la palabra: se reconoce porque queda muy por debajo de lo que piden los demás por el mismo modelo.
 */
export function pricedNewCars(listings: readonly CarListing[]): CarListing[] {
  const kept: CarListing[] = [];
  const models = groupBy(listings, listing => `${listing.marketSlug}|${electric(listing)}`);
  for (const group of models.values()) {
    const clean = group.filter(listing =>
      listing.priceUsd >= NEW_CAR_POLICY.minimumUsd && !listing.flags.some(flag => EXCLUDING_FLAGS.has(flag)));
    const sellers = groupBy(clean, sellerOf);
    if (sellers.size < NEW_CAR_POLICY.medianSellers) {
      kept.push(...clean);
      continue;
    }
    // La mediana de vendedores y no de avisos: quien publica entregas publica muchas.
    const median = quantile([...sellers.values()].map(own => quantile(own.map(listing => listing.priceUsd), 0.5)), 0.5);
    kept.push(...clean.filter(listing => listing.priceUsd >= median * NEW_CAR_POLICY.minimumOfMedian));
  }
  return kept;
}

/** El precio más bajo que alguien más sostiene, o null. */
function supportedFloor(sellers: readonly CarListing[]): CarListing | null {
  return sellers.find((listing, index) => {
    if (listing.official) return true;
    const next = sellers[index + 1];
    return !!next && next.priceUsd <= listing.priceUsd * (1 + NEW_CAR_POLICY.supportGap);
  }) ?? null;
}

type Reference = Omit<PublicCarNewPrice, "gapUsd" | "gap">;

export interface NewCarPrices {
  /** Lo que sale 0 km un auto como éste, con la diferencia; null si no hay con qué compararlo. */
  of(used: Pick<CarListing, "marketSlug" | "trim" | "fuel" | "priceUsd" | "currencyInferred" | "flags">): PublicCarNewPrice | null;
  /** El «desde» de un modelo, sea cual sea su combustible. */
  modelFrom(marketSlug: string): Reference | null;
}

export function newCarPrices(listings: readonly CarListing[]): NewCarPrices {
  const priced = pricedNewCars(listings);
  const reference = (group: readonly CarListing[], basis: Reference["basis"], pick: (sellers: CarListing[]) => { priceUsd: number; year: number } | null): Reference | null => {
    const sellers = cheapestPerSeller(group);
    const chosen = pick(sellers);
    return chosen && { priceUsd: Math.round(chosen.priceUsd), basis, year: chosen.year, adverts: group.length, sellers: sellers.length };
  };
  const models = new Map([...groupBy(priced, listing => `${listing.marketSlug}|${electric(listing)}`)]
    .map(([name, group]) => [name, reference(group, "model", supportedFloor)] as const));
  const versions = new Map([...groupBy(priced.filter(listing => listing.trim), listing => `${listing.marketSlug}|${electric(listing)}|${listing.trim}`)]
    .map(([name, group]) => [name, reference(group, "version", sellers =>
      sellers.length >= 2 || sellers.some(listing => listing.official)
        ? { priceUsd: quantile(sellers.map(listing => listing.priceUsd), 0.5), year: Math.max(...sellers.map(listing => listing.year)) }
        : null)] as const));
  return {
    of(used) {
      // Sin una moneda escrita, o con un número que no es el precio, la diferencia sería inventada.
      if (used.currencyInferred || used.flags.includes("financing") || used.flags.includes("price_mismatch")) return null;
      const model = `${used.marketSlug}|${electric(used)}`;
      const found = (used.trim ? versions.get(`${model}|${used.trim}`) : null) ?? models.get(model) ?? null;
      if (!found) return null;
      const gapUsd = found.priceUsd - used.priceUsd;
      const gap = round3(gapUsd / found.priceUsd);
      return gap < -NEW_CAR_POLICY.maximumOver ? null : { ...found, gapUsd, gap };
    },
    modelFrom(marketSlug) {
      const both = [models.get(`${marketSlug}|false`), models.get(`${marketSlug}|true`)].filter((item): item is Reference => !!item);
      return both.sort((a, b) => a.priceUsd - b.priceUsd)[0] ?? null;
    },
  };
}

/** Una fila pública de 0 km: la misma forma que un usado, sin lo que sólo significa algo en un usado. */
export function publicNewCar(listing: CarListing): PublicCarListing | null {
  const row = publicCarListing(listing, null);
  if (!row) return null;
  return {
    ...row,
    condition: "new",
    // `kmQuality` trata al cero como un relleno, que en un usado lo es; acá es el dato.
    km: 0,
    official: !!listing.official,
    priceFrom: !!listing.priceFrom,
    yearInferred: !!listing.yearInferred,
    risks: [],
    reference: null,
    newPrice: null,
  };
}

function usedOfFewYears(market: PublicCarMarketSnapshot | undefined, newYear: number, fromUsd: number | null): PublicCarNewModel["used"] {
  const { from, target, to } = NEW_CAR_POLICY.usedAge;
  const row = (market?.years ?? [])
    .filter(year => newYear - year.year >= from && newYear - year.year <= to)
    .sort((a, b) => Math.abs(newYear - a.year - target) - Math.abs(newYear - b.year - target) || b.n - a.n)[0];
  if (!row || !fromUsd) return null;
  return { year: row.year, medianUsd: row.median, n: row.n, gap: round3((fromUsd - row.median) / fromUsd) };
}

export function buildNewCarCatalog(listings: readonly CarListing[], context: {
  now: Date; generatedAt: string; usdUyu: number; lastReadAt: string | null; reportedTotal: number | null;
  prices: NewCarPrices; markets: readonly PublicCarMarketSnapshot[];
}): { listings: PublicCarListing[]; meta: PublicCarNewCatalogMeta } {
  const cutoff = context.now.getTime() - CAR_CATALOG_FRESH_DAYS * 86_400_000;
  const fresh = pricedNewCars(foldNewCarCopies(listings.filter(listing => Date.parse(listing.lastSeen) >= cutoff)));
  const rows = fresh.map(publicNewCar).filter((row): row is PublicCarListing => !!row).sort((a, b) => a.key.localeCompare(b.key));
  const markets = new Map(context.markets.map(market => [market.slug, market] as const));
  const models = [...groupBy(fresh, listing => listing.marketSlug)].map(([slug, group]): PublicCarNewModel => {
    const from = context.prices.modelFrom(slug);
    return {
      slug, brandSlug: group[0]!.brandSlug, brand: group[0]!.brand, model: group[0]!.model,
      listings: group.length, sellers: new Set(group.map(sellerOf)).size,
      fromUsd: from?.priceUsd ?? null,
      used: usedOfFewYears(markets.get(slug), from?.year ?? Math.max(...group.map(listing => listing.year)), from?.priceUsd ?? null),
    };
  });
  return {
    listings: rows,
    meta: {
      key: "uy-cars-new", generatedAt: context.generatedAt, freshDays: CAR_CATALOG_FRESH_DAYS, listings: rows.length,
      usdUyu: context.usdUyu, lastReadAt: context.lastReadAt, reportedTotal: context.reportedTotal,
      models: models.sort((a, b) => b.listings - a.listings || a.slug.localeCompare(b.slug)),
    },
  };
}
