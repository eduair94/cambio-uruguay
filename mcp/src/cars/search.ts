// search_used_cars: the car directory (used, 0 km or both) with the filters the site offers.
// Brand and model accept plain names; they are resolved to site slugs, and a name the directory
// does not list ("JMEV", which it files under JMC) is searched in the adverts instead of
// answering that there are none.

import { fmt, fold, siteUrl, slugify, type QueryValue } from "../format.js";
import type { ToolOutput } from "../output.js";
import { TTL, type SiteApi } from "../site.js";
import { carLine, compactCar, type RawCar } from "./compact.js";

export const CAR_CONDITIONS = ["used", "new", "all"] as const;
export type CarCondition = (typeof CAR_CONDITIONS)[number];

export interface CarSearchInput {
  /** used (default), new = 0 km, all = both together. */
  condition?: CarCondition;
  text?: string;
  brand?: string;
  model?: string;
  yearMin?: number;
  yearMax?: number;
  kmMax?: number;
  priceMinUsd?: number;
  priceMaxUsd?: number;
  /** What the text of the advert says, all of it at once. */
  says?: string[];
  downPaymentMaxUsd?: number;
  maxLitersPer100Km?: number;
  /** Electric cars only: km on one charge. */
  minRangeKm?: number;
  partsEase?: string;
  fuel?: string;
  transmission?: "manual" | "automatica";
  body?: string;
  size?: string;
  doors?: number;
  color?: string;
  department?: string;
  seller?: "dealer" | "private";
  source?: string;
  priceDrop?: boolean;
  onlyOpportunities?: boolean;
  noDeclaredRisk?: boolean;
  sinceDays?: number;
  sort?: string;
  page?: number;
  limit?: number;
}

interface Facet {
  slug: string;
  name: string;
  count: number;
}

interface CarsResponse {
  generatedAt?: string;
  usdUyu?: number;
  total?: number;
  page?: number;
  perPage?: number;
  items?: RawCar[];
  facets?: { brands?: Facet[]; models?: Facet[]; bodies?: Facet[] };
}

/** The site's own value for which cars a search looks at (`estado`). */
const stateOf = (condition?: CarCondition) => (condition === "new" ? "0km" : condition === "all" ? "todos" : undefined);

export interface ResolvedCar {
  brand?: string;
  model?: string;
  /** Words to look for in the adverts, when the directory lists no such brand or model. */
  text?: string;
}

/** Plain brand/model names → the slugs the site filters by (model = "brand-model"). */
export async function resolveCarModel(site: SiteApi, brand?: string, model?: string, condition?: CarCondition): Promise<ResolvedCar> {
  const brandSlug = brand ? slugify(brand) : undefined;
  if (!brandSlug) {
    if (!model) return {};
    // The key of a model ("volkswagen-gol") names its brand; "cr-v" looks like one and is not.
    const key = model.trim();
    if (!key.includes("-") || slugify(key) !== key) return { text: key };
    const { total } = await site.get<CarsResponse>("/api/cars", { model: key, estado: stateOf(condition) }, { ttlMs: TTL.catalog });
    if (total) return { model: key };
    // Not every advert writes the hyphen: "c4-cactus" is in none, "cr-v" in most.
    const found = async (q: string) => (await site.get<CarsResponse>("/api/cars", { q, estado: stateOf(condition) }, { ttlMs: TTL.catalog })).total;
    const spaced = key.replace(/-/g, " ");
    return { text: !(await found(key)) && (await found(spaced)) ? spaced : key };
  }
  if (model && slugify(model).startsWith(`${brandSlug}-`)) return { brand: brandSlug, model: slugify(model) };
  const res = await site.get<CarsResponse>("/api/cars", { brand: brandSlug, estado: stateOf(condition) }, { ttlMs: TTL.catalog });
  const models = res.facets?.models ?? [];
  if (!model) return res.total === 0 && !models.length ? { text: brand!.trim() } : { brand: brandSlug };
  const wanted = fold(model);
  const modelSlug = slugify(model);
  const hit =
    models.find((m) => fold(m.name) === wanted) ??
    models.find((m) => m.slug === `${brandSlug}-${modelSlug}`) ??
    models.find((m) => fold(m.name).startsWith(wanted));
  if (hit) return { brand: brandSlug, model: hit.slug };
  return res.total === 0 && !models.length ? { text: `${brand!.trim()} ${model.trim()}` } : { brand: brandSlug, text: model.trim() };
}

export function carSearchParams(input: CarSearchInput, slugs: ResolvedCar): Record<string, QueryValue> {
  const isNew = input.condition === "new";
  const sort = input.sort ?? "recent";
  return {
    // Its page is the directory of 0 km cars: `estado` is not in its link (searchUsedCars).
    estado: stateOf(input.condition),
    q: [slugs.text, input.text].filter(Boolean).join(" ") || undefined,
    brand: slugs.brand,
    model: slugs.model,
    yearMin: input.yearMin,
    yearMax: input.yearMax,
    kmMax: isNew ? undefined : input.kmMax,
    l100Max: input.maxLitersPer100Km,
    autonomiaMin: input.minRangeKm,
    rep: input.partsEase,
    priceMin: input.priceMinUsd,
    priceMax: input.priceMaxUsd,
    dice: input.says?.join(",") || undefined,
    entregaMax: input.downPaymentMaxUsd,
    fuel: input.fuel,
    transmission: input.transmission,
    body: input.body,
    size: input.size,
    doors: input.doors,
    color: input.color,
    department: input.department,
    seller: input.seller,
    source: input.source,
    priceDrop: input.priceDrop,
    opportunity: isNew ? undefined : input.onlyOpportunities,
    noRisk: isNew ? undefined : input.noDeclaredRisk,
    sinceDays: input.sinceDays,
    // The directory opens with the best opportunities: this tool's own default always travels.
    sort: isNew && !NEW_SORTS.includes(sort) ? "price_asc" : sort,
    page: input.page && input.page > 1 ? input.page : undefined,
  };
}

/** The orders a 0 km car can have: it has no kilometres, no cohort and only this year's models. */
const NEW_SORTS = ["recent", "price_asc", "price_desc", "consumption_asc", "range_desc", "parts_easy"];

const SORT_LABEL: Record<string, string> = {
  recent: "más recientes",
  opportunity: "mejor oportunidad",
  price_asc: "más baratos",
  price_desc: "más caros",
  km_asc: "menos kilómetros",
  year_desc: "más nuevos",
  consumption_asc: "menor consumo",
  range_desc: "más autonomía, sólo eléctricos",
  parts_easy: "repuestos más fáciles de conseguir",
};

const NOUN: Record<CarCondition, string> = { used: "autos usados", new: "autos 0 km", all: "autos (usados y 0 km)" };

export async function searchUsedCars(site: SiteApi, input: CarSearchInput): Promise<ToolOutput> {
  const condition = input.condition ?? "used";
  let slugs = await resolveCarModel(site, input.brand, input.model, condition);
  let params = carSearchParams(input, slugs);
  let res = await site.get<CarsResponse>("/api/cars", params, { ttlMs: TTL.search });
  // "Geely Seagull": the model exists and the brand is another one (BYD). Nothing found would be false.
  // It is the brand only if brand and words alone find nothing either: otherwise the price, the
  // year or the place emptied the search, and that is the answer.
  let wrongBrand = false;
  const ofBrand = { estado: stateOf(input.condition), q: slugs.text, brand: slugs.brand };
  if (!res.total && slugs.brand && slugs.text && !(await site.get<CarsResponse>("/api/cars", ofBrand, { ttlMs: TTL.search })).total) {
    const anyBrand = { text: slugs.text };
    const wider = await site.get<CarsResponse>("/api/cars", carSearchParams(input, anyBrand), { ttlMs: TTL.search });
    if (wider.total) {
      wrongBrand = true;
      slugs = anyBrand;
      params = carSearchParams(input, slugs);
      res = wider;
    }
  }
  const limit = Math.max(1, Math.min(24, input.limit ?? 10));
  const items = (res.items ?? []).slice(0, limit).map(compactCar);
  const { estado: _estado, ...rest } = params;
  const url = condition === "new" ? siteUrl("/autos-0km-uruguay", rest) : siteUrl("/autos-usados-uruguay", params);
  const sort = String(params.sort);
  // Some clients hand the model only `data`: what qualifies the list goes in both.
  const notes: string[] = [];
  const lines = [
    `${fmt(res.total ?? 0)} ${NOUN[condition]} coinciden (orden: ${SORT_LABEL[sort] ?? sort}).`,
    ...items.map((c, n) => `${n + 1}. ${carLine(c)}`),
  ];
  // The first ones shown may all be 0 km: that is not "there are no used ones".
  if (condition === "all" && !params.page && (res.total ?? 0) > items.length) {
    const used = await site.get<CarsResponse>("/api/cars", { ...params, estado: undefined }, { ttlMs: TTL.search });
    const usedTotal = used.total ?? 0;
    notes.push(`De esos ${fmt(res.total!)}, ${fmt(usedTotal)} son usados y ${fmt(res.total! - usedTotal)} son 0 km.`);
    if (usedTotal && items.every((c) => c.isNew)) {
      const some = (used.items ?? []).slice(0, 3).map(compactCar);
      items.push(...some);
      lines.push(...some.map((c) => `- Usado: ${carLine(c)}`));
    }
  }
  if (wrongBrand) notes.push(`Con la marca «${input.brand}» no hay «${slugs.text}»: se buscó en todas las marcas. Fijate en cada aviso cuál es.`);
  else if (slugs.text && !input.brand) notes.push(`Sin la marca se buscó «${slugs.text}» en el texto de los avisos; con brand el filtro es exacto.`);
  else if (slugs.text) notes.push(`El directorio no lista «${slugs.text}» como marca o modelo: se buscaron esas palabras en los avisos.`);
  if (!items.length)
    notes.push(
      condition === "used"
        ? "Sin resultados: probá sin versión, con más años, con más presupuesto o con condition=\"all\" para sumar los 0 km."
        : "Sin resultados: probá sin versión o con más presupuesto."
    );
  lines.push(...notes);
  const brands = (res.facets?.brands ?? []).slice(0, 10);
  const models = (res.facets?.models ?? []).slice(0, 10);
  if (models.length) lines.push(`Modelos con más avisos: ${models.map((m) => `${m.name} (${fmt(m.count)})`).join(", ")}.`);
  else if (brands.length && !slugs.brand) lines.push(`Marcas con más avisos: ${brands.map((m) => `${m.name} (${fmt(m.count)})`).join(", ")}.`);
  lines.push(`Ver esta búsqueda en el sitio: ${url}`);
  lines.push("Precios en dólares. Si la moneda fue deducida (el aviso no la decía), confirmala con el vendedor. Un precio muy por debajo de los demás suele ser la entrega de una financiación.");
  return {
    text: lines.join("\n"),
    data: {
      total: res.total ?? 0,
      page: res.page ?? 1,
      condition,
      items,
      resolved: slugs,
      topModels: models,
      asOf: res.generatedAt?.slice(0, 10) ?? null,
      siteUrl: url,
      notes,
    },
  };
}
