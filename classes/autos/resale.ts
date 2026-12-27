// ¿Qué auto conviene para revender? (/mejores-autos-para-revender-uruguay)
//
// Dos preguntas sobre los mismos avisos del directorio:
//
// 1. Qué modelos conservan el precio. Se compara lo que HOY se pide por el modelo con lo que hoy se
//    pide por el mismo modelo tres años más viejo. No es un pronóstico: es la foto de hoy, y por eso
//    no ve una baja general del mercado (la página lo dice y muestra la baja de 90 días al lado).
// 2. Cuánto se pide por los autos de nicho (deportivos, 4x4 viejas, descapotables). De a un modelo hay
//    dos o tres avisos, así que se juntan por familia con una lista escrita a mano.
//
// Se mide la oferta, no la venta: son precios pedidos.
import { groupPhoto, modelPhoto } from "./modelAvailability";
import { CAR_CATALOG_FRESH_DAYS } from "./project";
import { depreciationOf, rawAnnualDropOf, reportable, CAR_REPORT_POLICY } from "./report";
import { SALE_SPEED_POLICY, saleTierOf, type SaleSpeedModel } from "./saleSpeed";
import { quantile } from "./stats";
import type { CarListing } from "./types";
import type {
  PublicCarReportDepreciationPoint, PublicCarResaleFamily, PublicCarResaleGroup, PublicCarResaleModel, PublicCarResaleSnapshotData,
} from "./publicTypes";

export const CAR_RESALE_POLICY = {
  /** El plazo del régimen de retornados: un año de dueño afuera más dos acá. */
  years: 3,
  /** Avisos del modelo para publicarlo. */
  minimumAdverts: CAR_REPORT_POLICY.minimumAdverts,
  /**
   * La recta de todos los años y la comparación directa de cada año contra tres antes tienen que
   * coincidir dentro de esto. Si no, un cambio de generación o un año raro está decidiendo la cifra
   * (medido el 26/12/2026: Mitsubishi L200, 76 % contra 93 %).
   */
  maximumDisagreement: 0.08,
  /** Avisos de una familia para decir un precio. */
  minimumFamilyAdverts: 5,
} as const;

const round2 = (value: number): number => Math.round(value * 100) / 100;
const fold = (text: string): string => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Quien publica en la categoría para COMPRAR un auto pone un precio cualquiera. */
const WANTED = /^\W*(compro|busco|permuto)\b/;

interface ResaleFamilyRule {
  id: string;
  label: string;
  group: PublicCarResaleGroup;
  /** Marca, como la escribe el catálogo y sin tildes; ausente = cualquiera. */
  brand?: string;
  /** Contra modelo + título, sin tildes y en minúsculas. */
  match: RegExp;
  not?: RegExp;
  yearMax?: number;
  /** Los filtros del directorio que más se le parecen; null si ninguno la junta. */
  search: { brand?: string; model?: string; q?: string } | null;
}

/** Los autos que se nombran cuando se habla de revender, más los que de verdad aparecen en los avisos. */
export const CAR_RESALE_FAMILIES: readonly ResaleFamilyRule[] = [
  { id: "bmw-m", label: "BMW M (M2, M3, M4…)", group: "deportivo", brand: "bmw", match: /\bm[2-8]\b/, search: { brand: "bmw", model: "bmw-serie-m" } },
  { id: "porsche-deportivos", label: "Porsche 911, Boxster y Cayman", group: "deportivo", brand: "porsche", match: /\b(911|carrera|boxster|cayman|718)\b/, search: { brand: "porsche" } },
  { id: "golf-gti", label: "Volkswagen Golf GTI y R", group: "deportivo", brand: "volkswagen", match: /\bgolf\b.*\b(gti|r(?![- ]?line))\b/, search: { brand: "volkswagen", q: "gti" } },
  { id: "mini-cooper", label: "Mini Cooper S y John Cooper Works", group: "deportivo", brand: "mini", match: /\bcooper s\b|\bjcw\b|john cooper/, not: /countryman|\bcooper s[- ]?e\b/, search: { brand: "mini", q: "cooper s" } },
  { id: "mercedes-amg", label: "Mercedes-AMG (A45, C43, GLE 53…)", group: "deportivo", brand: "mercedes-benz", match: /\b(?:a|c|e|s|g|cla|clk|cls|gla|glb|glc|gle|gls|ml|sl|slk|slc) ?(?:35|43|45|53|55|63|65)\b|\bamg gt\b/, search: { brand: "mercedes-benz", q: "amg" } },
  { id: "audi-s", label: "Audi TT, S y RS", group: "deportivo", brand: "audi", match: /\b(tt|tts|r8|rs ?[3-7q]\d?|s[3-8])\b/, search: { brand: "audi", model: "audi-s3" } },
  { id: "camaro", label: "Chevrolet Camaro", group: "deportivo", brand: "chevrolet", match: /\bcamaro\b/, search: { brand: "chevrolet", model: "chevrolet-camaro" } },
  { id: "mustang", label: "Ford Mustang", group: "deportivo", brand: "ford", match: /\bmustang\b/, not: /mach[- ]?e/, search: { brand: "ford", model: "ford-mustang" } },
  { id: "civic-si", label: "Honda Civic Si y Type R", group: "deportivo", brand: "honda", match: /\bcivic\b.*\b(si|type ?r)\b/, search: { brand: "honda", model: "honda-civic" } },
  { id: "wrx", label: "Subaru WRX", group: "deportivo", brand: "subaru", match: /\b(wrx|sti)\b/, search: { brand: "subaru", model: "subaru-wrx" } },
  { id: "lancer-evo", label: "Mitsubishi Lancer Evolution", group: "deportivo", brand: "mitsubishi", match: /\blancer\b.*\bevo(lution)?\b/, search: { brand: "mitsubishi", q: "evo" } },
  { id: "japoneses", label: "Nissan Z, Mazda MX-5 y RX, Honda S2000, Toyota Supra", group: "deportivo", match: /\b(350z|370z|300zx|mx-?5|miata|rx-?[78]|s2000|supra|gt86|gr86)\b/, search: null },
  { id: "descapotables", label: "Descapotables de cualquier marca", group: "descapotable", match: /\b(cabrio|cabriolet|convertible|descapotable|roadster|spider)\b/, search: { q: "cabrio" } },
  { id: "defender", label: "Land Rover Defender clásico (hasta 2016)", group: "4x4", brand: "land rover", match: /\bdefender\b/, yearMax: 2016, search: { brand: "land-rover", q: "defender" } },
  { id: "wrangler", label: "Jeep Wrangler", group: "4x4", brand: "jeep", match: /\bwrangler\b/, search: { brand: "jeep", model: "jeep-wrangler" } },
  { id: "land-cruiser", label: "Toyota Land Cruiser y Prado", group: "4x4", brand: "toyota", match: /\b(land cruiser|prado)\b/, search: { brand: "toyota", model: "toyota-land-cruiser" } },
  { id: "montero", label: "Mitsubishi Montero y Pajero", group: "4x4", brand: "mitsubishi", match: /\b(montero|pajero)\b/, search: { brand: "mitsubishi", model: "mitsubishi-montero" } },
  { id: "rav4-vieja", label: "Toyota RAV4 vieja (hasta 2005)", group: "4x4", brand: "toyota", match: /\brav ?-?4\b/, yearMax: 2005, search: { brand: "toyota", model: "toyota-rav4" } },
];

/** Las familias de un aviso. Un auto puede estar en dos: un Mini Cooper S descapotable. */
export function resaleFamiliesOf(car: Pick<CarListing, "brand" | "model" | "title" | "year">): string[] {
  const brand = fold(car.brand);
  const text = fold(`${car.model} ${car.title}`);
  return CAR_RESALE_FAMILIES.filter(rule =>
    (!rule.brand || brand === rule.brand)
    && (!rule.yearMax || car.year <= rule.yearMax)
    && rule.match.test(text)
    && !rule.not?.test(text)).map(rule => rule.id);
}

/**
 * Lo que conserva el modelo a tres años. Dos medidas del mismo dato: la recta sobre todos los años
 * (`rawAnnualDropOf`) y la mediana de cada año contra el de tres antes. Se publica la recta y sólo si
 * las dos coinciden.
 */
export function keepAfter(points: readonly PublicCarReportDepreciationPoint[], years: number = CAR_RESALE_POLICY.years): number | null {
  const drop = rawAnnualDropOf(points);
  if (drop === null || drop >= 0.5) return null;
  const fitted = (1 - drop) ** years;
  const byYear = new Map(points.map(point => [point.year, point.medianUsd]));
  const pairs = points.flatMap(point => {
    const older = byYear.get(point.year - years);
    return older && point.medianUsd > 0 ? [older / point.medianUsd] : [];
  });
  if (!pairs.length || Math.abs(quantile(pairs, 0.5) - fitted) > CAR_RESALE_POLICY.maximumDisagreement) return null;
  // Una recta que sube con la edad no promete ganancia: con precios pedidos es ruido o equipamiento.
  return round2(Math.min(1, fitted));
}

export function buildCarResale(
  listings: readonly CarListing[],
  options: {
    now: Date;
    maxYear: number;
    sale: SaleSpeedModel | null;
    negotiationCut: number | null;
    /** `key` de los avisos que declaran deuda, choque u otro riesgo: ya los leyó analyzeCarRisk. */
    risky: ReadonlySet<string>;
  },
): PublicCarResaleSnapshotData {
  // La corrida trae también avisos que ya nadie ve: el directorio no los muestra y «hoy» no los cuenta.
  const cutoff = options.now.getTime() - CAR_CATALOG_FRESH_DAYS * 86_400_000;
  const rows = listings.filter(car =>
    Date.parse(car.lastSeen) >= cutoff && reportable(car) && !options.risky.has(car.key) && !WANTED.test(fold(car.title)));
  const byModel = new Map<string, CarListing[]>();
  for (const row of rows) {
    const group = byModel.get(row.marketSlug);
    if (group) group.push(row);
    else byModel.set(row.marketSlug, [row]);
  }

  const { sale } = options;
  const base = sale && sale.base > 0 ? sale.base : null;
  const measured = [...byModel].flatMap(([marketSlug, group]) => {
    if (group.length < CAR_RESALE_POLICY.minimumAdverts) return [];
    const keep3 = keepAfter(depreciationOf(group, options.maxYear));
    if (keep3 === null) return [];
    const own = sale?.models.get(marketSlug);
    return [{
      marketSlug,
      brand: group[0]!.brand,
      model: group[0]!.model,
      adverts: group.length,
      medianYear: Math.round(quantile(group.map(row => row.year), 0.5)),
      medianUsd: Math.round(quantile(group.map(row => row.priceUsd), 0.5)),
      keep3,
      early: own && own.adverts >= SALE_SPEED_POLICY.minBasisAdverts
        ? { share: round2(own.early / own.adverts), adverts: own.adverts, tier: saleTierOf(own.early / own.adverts) }
        : null,
      photo: modelPhoto(group),
    }];
  });
  const typicalKeep3 = measured.length ? round2(quantile(measured.map(model => model.keep3), 0.5)) : null;
  const models: PublicCarResaleModel[] = measured
    .map(model => ({
      ...model,
      both: typicalKeep3 !== null && model.keep3 > typicalKeep3 && model.early?.tier === 'fast',
    }))
    .sort((a, b) => b.keep3 - a.keep3 || b.adverts - a.adverts);

  const byFamily = new Map<string, CarListing[]>(CAR_RESALE_FAMILIES.map(rule => [rule.id, []]));
  for (const row of rows) for (const id of resaleFamiliesOf(row)) byFamily.get(id)!.push(row);
  const families: PublicCarResaleFamily[] = CAR_RESALE_FAMILIES.map(rule => {
    const own = byFamily.get(rule.id)!;
    const prices = own.map(row => row.priceUsd);
    const years = own.map(row => row.year);
    return {
      id: rule.id,
      label: rule.label,
      group: rule.group,
      adverts: own.length,
      years: own.length ? { from: Math.min(...years), to: Math.max(...years) } : null,
      price: own.length >= CAR_RESALE_POLICY.minimumFamilyAdverts
        ? { low: Math.round(quantile(prices, 0.25)), median: Math.round(quantile(prices, 0.5)), high: Math.round(quantile(prices, 0.75)) }
        : null,
      photo: groupPhoto(own),
      search: rule.search && { ...rule.search, ...(rule.yearMax ? { yearMax: rule.yearMax } : {}) },
    };
  });

  return {
    adverts: rows.length,
    typicalKeep3,
    early: base === null ? null : { share: round2(base), days: SALE_SPEED_POLICY.earlyDays },
    negotiationCut: options.negotiationCut,
    models,
    families,
  };
}
