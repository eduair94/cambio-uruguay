// Los autos 0 km: la lista que publica /autos-0km-uruguay y el precio nuevo contra el que se muestra
// cada usado. Va aparte de los usados a propósito: un 0 km en la misma lista entraría en cohortes,
// oportunidades, informe y velocidad de venta, que miden otro mercado.
//
// Reglas del precio 0 km (medidas sobre el barrido completo, ver docs/app/AUTOS.md, «Autos 0 km»):
// - un precio por vendedor: una concesionaria publica el mismo auto quince veces;
// - no cuentan los avisos cuyo precio puede ser una entrega ni los que quedan muy por debajo de la
//   mediana de su modelo («Entrega US$ 5.990 y cuotas» se publica como precio);
// - sólo se comparan autos del mismo modelo Y del mismo año (dueño, 24/12/2026): un 2015 contra uno
//   2026 es otra generación u otro equipamiento, y la diferencia no dice nada;
// - primero la misma versión; si no hay, el 0 km más barato de su modelo, y sólo si lo respaldan la
//   tienda oficial u otro vendedor con un precio parecido: un solo aviso barato no fija un «desde»;
// - un eléctrico nunca se compara con uno a combustión aunque el modelo se llame igual.
import { EXCLUDING_FLAGS } from "./normalize";
import { advertOf, CAR_CATALOG_FRESH_DAYS, publicCarListing } from "./project";
import type {
  PublicCarListing, PublicCarNewCatalogMeta, PublicCarNewModel, PublicCarNewPrice, PublicCarOwnership, PublicCarPartsGrade, PublicCarReviewGrade, PublicCarUsedPrice,
} from "./publicTypes";
import { declaredRisks } from "./risk";
import { quantile } from "./stats";
import { buildTrimIndex, matchTrim, mineTrims, trimLabelFor, type TrimCorpusRow, type TrimIndex } from "./catalog/trims";
import type { CarDetail, CarListing, CarModelVocabulary } from "./types";

export const NEW_CAR_POLICY = {
  /** Debajo de esta parte de la mediana de su modelo, el número no es el precio del auto. */
  minimumOfMedian: 0.5,
  /** Con menos vendedores que éstos no hay mediana que sirva de vara. */
  medianSellers: 3,
  /** Otro vendedor respalda un «desde» si pide a lo sumo este tanto más. */
  supportGap: 0.15,
  /**
   * Del mismo año, una diferencia mayor que ésta es otra versión o un precio mal cargado: no describe a
   * ninguno de los dos.
   */
  maximumGap: 0.5,
  /** Ningún 0 km se vende por menos; con pocos vendedores es la única vara. */
  minimumUsd: 7_000,
  /** Cuántos vendedores de usados hacen falta para decir cuánto sale uno. */
  usedSellers: 3,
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
 * varios avisos (uno por color o por sucursal). Queda el visto más recientemente —o uno del mismo día
 * del que ya leímos la ficha, que trae las fotos y el equipamiento—, con la primera fecha en que se
 * vio cualquiera de ellos. Una copia sin versión es la misma oferta que la única versión nombrada entre
 * las demás: la versión puede venir de la ficha, y las fichas se leen de a una.
 */
export function foldNewCarCopies(listings: readonly CarListing[]): CarListing[] {
  const alike = groupBy(listings, listing => [
    sellerOf(listing), listing.marketSlug, listing.year, listing.engine, listing.transmission, listing.fuel,
    listing.price, listing.currency,
  ].join("|"));
  const offers = [...alike.values()].flatMap(copies => {
    const versions = groupBy(copies, copy => copy.trim ?? "");
    return versions.size === 2 && versions.has("") ? [copies] : [...versions.values()];
  });
  return offers.map(copies => {
    const byDate = [...copies].sort((a, b) => b.lastSeen.localeCompare(a.lastSeen) || a.key.localeCompare(b.key));
    const sameDay = Date.parse(byDate[0]!.lastSeen) - 86_400_000;
    const newest = byDate.find(copy => copy.detail && Date.parse(copy.lastSeen) >= sameDay) ?? byDate[0]!;
    const firstSeen = copies.reduce((first, copy) => (copy.firstSeen < first ? copy.firstSeen : first), newest.firstSeen);
    const named = newest.trim ? newest : copies.find(copy => copy.trim) ?? newest;
    return { ...newest, trim: named.trim, trimLabel: named.trimLabel, firstSeen };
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
type ModelFrom = Reference & { yearInferred: boolean; electric: boolean };

/** La diferencia entre el 0 km y el usado, sobre el precio 0 km; null si no puede ser del mismo auto. */
function gapBetween(newUsd: number, usedUsd: number): { gapUsd: number; gap: number } | null {
  const gapUsd = newUsd - usedUsd;
  const gap = round3(gapUsd / newUsd);
  return Math.abs(gap) > NEW_CAR_POLICY.maximumGap ? null : { gapUsd, gap };
}

/** Sin una moneda escrita, o con un número que no es el precio, la diferencia sería inventada. */
const pricedForSure = (car: Pick<CarListing, "currencyInferred" | "flags">): boolean =>
  !car.currencyInferred && !car.flags.includes("financing") && !car.flags.includes("price_mismatch");

/** El grupo con el que se compara un auto: mismo modelo, mismo año y los dos eléctricos o ninguno. */
const cohortOf = (car: Pick<CarListing, "marketSlug" | "year" | "fuel">): string => `${car.marketSlug}|${car.year}|${electric(car)}`;

export interface NewCarPrices {
  /** Lo que sale 0 km un auto como éste, con la diferencia; null si no hay con qué compararlo. */
  of(used: Pick<CarListing, "marketSlug" | "year" | "trim" | "fuel" | "priceUsd" | "currencyInferred" | "flags">): PublicCarNewPrice | null;
  /** El «desde» de un modelo, sea cual sea su año y su combustible. */
  modelFrom(marketSlug: string): ModelFrom | null;
}

export function newCarPrices(listings: readonly CarListing[]): NewCarPrices {
  const priced = pricedNewCars(listings);
  // Una web que no dice el año sirve para el «desde» del modelo, no para comparar un año con otro.
  const dated = priced.filter(listing => !listing.yearInferred);
  const reference = (group: readonly CarListing[], basis: Reference["basis"], pick: (sellers: CarListing[]) => number | null): Reference | null => {
    const sellers = cheapestPerSeller(group);
    const priceUsd = pick(sellers);
    return priceUsd === null ? null : { priceUsd: Math.round(priceUsd), basis, year: group[0]!.year, adverts: group.length, sellers: sellers.length };
  };
  const models = new Map([...groupBy(dated, listing => cohortOf(listing))]
    .map(([name, group]) => [name, reference(group, "model", sellers => supportedFloor(sellers)?.priceUsd ?? null)] as const));
  const versions = new Map([...groupBy(dated.filter(listing => listing.trim), listing => `${cohortOf(listing)}|${listing.trim}`)]
    .map(([name, group]) => [name, reference(group, "version", sellers =>
      sellers.length >= 2 || sellers.some(listing => listing.official) ? quantile(sellers.map(listing => listing.priceUsd), 0.5) : null)] as const));
  const floors = new Map([...groupBy(priced, listing => listing.marketSlug)].map(([slug, group]) => {
    const found = [...groupBy(group, listing => String(electric(listing))).values()].flatMap((own): ModelFrom[] => {
      const sellers = cheapestPerSeller(own);
      const floor = supportedFloor(sellers);
      return floor ? [{
        priceUsd: Math.round(floor.priceUsd), basis: "model", year: floor.year, adverts: own.length, sellers: sellers.length,
        yearInferred: !!floor.yearInferred, electric: electric(floor),
      }] : [];
    });
    return [slug, found.sort((a, b) => a.priceUsd - b.priceUsd)[0] ?? null] as const;
  }));
  return {
    of(used) {
      if (!pricedForSure(used)) return null;
      const cohort = cohortOf(used);
      const found = (used.trim ? versions.get(`${cohort}|${used.trim}`) : null) ?? models.get(cohort) ?? null;
      const difference = found && gapBetween(found.priceUsd, used.priceUsd);
      return found && difference && { ...found, ...difference };
    },
    modelFrom: marketSlug => floors.get(marketSlug) ?? null,
  };
}

type UsedReference = Omit<PublicCarUsedPrice, "gapUsd" | "gap">;

export interface UsedCarPrices {
  /** Lo que se pide por un usado del mismo modelo y año que este 0 km, con la diferencia. */
  of(fresh: Pick<CarListing, "marketSlug" | "year" | "yearInferred" | "trim" | "fuel" | "priceUsd" | "currencyInferred" | "flags">): PublicCarUsedPrice | null;
  /** Lo mismo para una fila de la tabla de modelos. */
  model(marketSlug: string, year: number, isElectric: boolean): UsedReference | null;
}

/**
 * Lo que sale comprarlo usado: la mediana de los vendedores (un precio por vendedor) de usados sin
 * daños, deudas ni papeles pendientes declarados. Con menos de tres no se dice ningún precio. Sólo los
 * avisos que el directorio todavía muestra: el botón de al lado abre esa lista.
 */
export function usedCarPrices(listings: readonly CarListing[], now: Date): UsedCarPrices {
  const cutoff = now.getTime() - CAR_CATALOG_FRESH_DAYS * 86_400_000;
  const clean = listings.filter(listing =>
    Date.parse(listing.lastSeen) >= cutoff &&
    pricedForSure(listing) && !listing.flags.some(flag => EXCLUDING_FLAGS.has(flag)) &&
    !declaredRisks(listing.title, listing.detail?.description ?? "").length);
  const reference = (group: readonly CarListing[], basis: UsedReference["basis"]): UsedReference | null => {
    const sellers = cheapestPerSeller(group);
    if (sellers.length < NEW_CAR_POLICY.usedSellers) return null;
    return { priceUsd: Math.round(quantile(sellers.map(listing => listing.priceUsd), 0.5)), basis, year: group[0]!.year, adverts: group.length };
  };
  const models = new Map([...groupBy(clean, listing => cohortOf(listing))].map(([name, group]) => [name, reference(group, "model")] as const));
  const versions = new Map([...groupBy(clean.filter(listing => listing.trim), listing => `${cohortOf(listing)}|${listing.trim}`)]
    .map(([name, group]) => [name, reference(group, "version")] as const));
  return {
    of(fresh) {
      if (fresh.yearInferred || !pricedForSure(fresh)) return null;
      const cohort = cohortOf(fresh);
      const found = (fresh.trim ? versions.get(`${cohort}|${fresh.trim}`) : null) ?? models.get(cohort) ?? null;
      const difference = found && gapBetween(fresh.priceUsd, found.priceUsd);
      return found && difference && { ...found, ...difference };
    },
    model: (marketSlug, year, isElectric) => models.get(`${marketSlug}|${year}|${isElectric}`) ?? null,
  };
}

/**
 * Las versiones de los modelos que los usados no nombran: un modelo recién llegado no tiene ninguno, y sin
 * versión un 0 km no se puede comparar con otro. Se minan de los propios 0 km, títulos y fichas, y sólo para
 * esos modelos: en los demás manda el vocabulario de los usados, que es el que cruza los dos precios.
 */
export function newCarVersions(rows: readonly TrimCorpusRow[], known: readonly CarModelVocabulary[]): CarModelVocabulary[] {
  const keyOf = (vocabulary: CarModelVocabulary): string => `${vocabulary.brandId}|${vocabulary.modelId}`;
  const named = new Set(known.filter(vocabulary => vocabulary.trims.length).map(keyOf));
  return mineTrims(rows).filter(vocabulary => vocabulary.trims.length && !named.has(keyOf(vocabulary)));
}

/**
 * Un 0 km con su ficha: de ahí salen carrocería, puertas, color, medidas, equipamiento, galería y teléfono.
 * Las banderas y el precio siguen saliendo del aviso: las concesionarias escriben «financiamos», «permutamos»
 * o el precio de otra versión en la descripción de casi todos, y leídas como en un usado sacarían el auto
 * del catálogo o le cambiarían el precio. La versión, sólo si el título no la dice.
 */
export function withNewCarDetail(listing: CarListing, detail: CarDetail | null, trims: readonly string[] = [], index: TrimIndex = buildTrimIndex(trims)): CarListing {
  if (!detail) return listing;
  if (listing.trim || !detail.version) return { ...listing, detail };
  const trim = matchTrim(detail.version, index);
  return { ...listing, detail, trim, trimLabel: trimLabelFor(trim, trims) };
}

/** Lo que un 0 km comparte con un usado y calcula la corrida: teléfono, costo de tenerlo y repuestos. */
export interface NewCarExtras {
  hasContact?: boolean;
  ownership?: PublicCarOwnership | null;
  parts?: PublicCarPartsGrade | null;
  review?: PublicCarReviewGrade | null;
  advert?: PublicCarListing["advert"];
}

/** Una fila pública de 0 km: la misma forma que un usado, sin lo que sólo significa algo en un usado. */
export function publicNewCar(listing: CarListing, usedPrice: PublicCarUsedPrice | null = null, extras: NewCarExtras = {}): PublicCarListing | null {
  const row = publicCarListing(listing, null, !!extras.hasContact, extras.ownership ?? null, null, null, extras.parts ?? null, null, extras.review ?? null, extras.advert ?? null);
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
    usedPrice,
  };
}

/** El usado del mismo año que el 0 km más barato del modelo. */
function usedOfSameYear(from: ModelFrom | null, used: UsedCarPrices, marketSlug: string): PublicCarNewModel["used"] {
  if (!from || from.yearInferred) return null;
  const found = used.model(marketSlug, from.year, from.electric);
  const difference = found && gapBetween(from.priceUsd, found.priceUsd);
  return found && difference && { year: found.year, medianUsd: found.priceUsd, n: found.adverts, gap: difference.gap };
}

export function buildNewCarCatalog(listings: readonly CarListing[], context: {
  now: Date; generatedAt: string; usdUyu: number; lastReadAt: string | null; reportedTotal: number | null;
  prices: NewCarPrices; used: UsedCarPrices;
  ownershipOf?: (listing: CarListing) => PublicCarOwnership;
  partsOf?: (listing: CarListing) => PublicCarPartsGrade | null;
  reviewOf?: (listing: CarListing) => PublicCarReviewGrade | null;
  contactKeys?: ReadonlySet<string>;
}): { listings: PublicCarListing[]; meta: PublicCarNewCatalogMeta } {
  const cutoff = context.now.getTime() - CAR_CATALOG_FRESH_DAYS * 86_400_000;
  const fresh = pricedNewCars(foldNewCarCopies(listings.filter(listing => Date.parse(listing.lastSeen) >= cutoff)));
  const rows = fresh.map(listing => publicNewCar(listing, context.used.of(listing), {
    hasContact: !!context.contactKeys?.has(listing.key),
    ownership: context.ownershipOf?.(listing) ?? null,
    parts: context.partsOf?.(listing) ?? null,
    review: context.reviewOf?.(listing) ?? null,
    advert: advertOf(listing, context.usdUyu),
  })).filter((row): row is PublicCarListing => !!row).sort((a, b) => a.key.localeCompare(b.key));
  const models = [...groupBy(fresh, listing => listing.marketSlug)].map(([slug, group]): PublicCarNewModel => {
    const from = context.prices.modelFrom(slug);
    return {
      slug, brandSlug: group[0]!.brandSlug, brand: group[0]!.brand, model: group[0]!.model,
      listings: group.length, sellers: new Set(group.map(sellerOf)).size,
      fromUsd: from?.priceUsd ?? null,
      fromYear: from && !from.yearInferred ? from.year : null,
      used: usedOfSameYear(from, context.used, slug),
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
