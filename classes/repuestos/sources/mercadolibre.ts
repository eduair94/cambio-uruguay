// Repuestos usados de Mercado Libre por el puente :9656, partidos por marca (el buscador no pasa de
// 1.000 resultados por consulta). De los 9.842 del 21/12/2026, 6.088 son de la tienda de Autopartes Gil,
// que ya se lee de su sitio: se descartan acá.
//
// El puente es de todos los directorios y castiga a todos ante un 429: un pedido por vez, con pausa, con
// tope de reloj, y se corta a los tres pedidos sin respuesta. `cursor` dice por qué marca sigue la próxima.
import { fetchJson, sleep } from "../../rentals/net";
import { mlCarsApiBase } from "../../autos/sources/mercadolibre";
import { ML_USED_CONDITION } from "../../autos/sources/mercadolibre";
import { fold } from "../../autos/normalize";
import type { RawPart } from "../types";

export const ML_PARTS_CATEGORY = "MLU1748";
const PAGE_SIZE = 50;
const MAX_OFFSET = 1_000;
const MAX_FAILURES = 3;

interface MlFacet { id?: string; values?: Array<{ id?: string; name?: string; results?: number }> }
interface MlResult {
  id?: string;
  title?: string;
  permalink?: string;
  image?: string;
  condition?: string;
  price?: { amount?: number; currency?: string };
  seller?: { name?: string };
}
export interface MlPartsPage {
  paging?: { total?: number };
  filters?: MlFacet[];
  available_filters?: MlFacet[];
  results?: MlResult[];
}

export function mlPartsUrl(offset: number, brandId: string | null, apiBase = mlCarsApiBase()): string {
  const params = new URLSearchParams({
    country: "UY", limit: String(PAGE_SIZE), offset: String(offset), q: "repuesto", category: ML_PARTS_CATEGORY, ITEM_CONDITION: ML_USED_CONDITION,
  });
  if (brandId) params.set("BRAND", brandId);
  return `${apiBase}/search?${params}`;
}

/** Sólo vale una página que aplicó lo que se le pidió: sin la condición, el puente devuelve nuevos. */
export function mlPageMatches(page: MlPartsPage | null, brandId: string | null): page is MlPartsPage {
  if (!page || !Array.isArray(page.results)) return false;
  const applied = (id: string) => page.filters?.find(filter => filter.id === id)?.values?.map(value => value.id) ?? [];
  return applied("ITEM_CONDITION").includes(ML_USED_CONDITION) && (!brandId || applied("BRAND").includes(brandId));
}

export function mlPartsOf(page: MlPartsPage, brandName: string | null): RawPart[] {
  return (page.results ?? []).flatMap(result => {
    const id = String(result.id ?? "");
    const currency = String(result.price?.currency ?? "").toUpperCase();
    if (!/^MLU\d+$/.test(id) || !result.title || !result.permalink) return [];
    if (!/usad|used/.test(fold(result.condition ?? "")) || /autopartes gil/i.test(result.seller?.name ?? "")) return [];
    return [{
      source: "mercadolibre" as const,
      sourceId: id,
      title: result.title,
      brand: brandName,
      url: result.permalink,
      image: result.image ?? null,
      price: Number(result.price?.amount) || null,
      currency: currency === "USD" ? "USD" as const : "UYU" as const,
      condition: "usado" as const,
      // El puente sólo nombra al vendedor cuando es una tienda oficial.
      sellerName: result.seller?.name ?? null,
    }];
  });
}

export async function harvestMlParts(options: {
  cursor: string | null;
  gapMs: number;
  maxDurationMs: number;
  /** Las marcas del directorio de autos: el filtro BRAND de repuestos mezcla marcas de auto y de pieza. */
  isCarBrand: (name: string) => boolean;
  fetchPage?: (url: string) => Promise<MlPartsPage | null>;
}): Promise<{ parts: RawPart[]; requests: number; cursor: string | null; ok: boolean; note: string | null }> {
  const fetchPage = options.fetchPage ?? (url => fetchJson<MlPartsPage>(url, { timeoutMs: 45_000, retries: 0, unthrottled: true }));
  const started = Date.now();
  const byId = new Map<string, RawPart>();
  let requests = 0;
  let failures = 0;
  const outOfTime = () => Date.now() - started >= options.maxDurationMs;
  const read = async (offset: number, brandId: string | null): Promise<MlPartsPage | null> => {
    if (requests > 0 && options.gapMs > 0) await sleep(options.gapMs);
    requests++;
    const page = await fetchPage(mlPartsUrl(offset, brandId));
    if (mlPageMatches(page, brandId)) { failures = 0; return page; }
    failures++;
    return null;
  };
  const done = (cursor: string | null, note: string | null) =>
    ({ parts: [...byId.values()], requests, cursor, ok: byId.size > 0, note });

  const first = await read(0, null);
  if (!first) return done(options.cursor, "el puente no contestó");
  // La lista general también vale: trae los avisos sin marca declarada, que se identifican por el título.
  for (const part of mlPartsOf(first, null)) byId.set(part.sourceId, part);
  const brands = (first.available_filters?.find(filter => filter.id === "BRAND")?.values ?? [])
    .flatMap(value => (value.id && value.name && options.isCarBrand(value.name) ? [{ id: value.id, name: value.name }] : []))
    .sort((a, b) => a.id.localeCompare(b.id));
  if (!brands.length) return done(options.cursor, "sin marcas en la respuesta");
  const from = Math.max(0, brands.findIndex(brand => brand.id === options.cursor));
  const order = [...brands.slice(from), ...brands.slice(0, from)];
  for (const brand of order) {
    for (let offset = 0; offset < MAX_OFFSET; offset += PAGE_SIZE) {
      if (outOfTime()) return done(brand.id, "presupuesto de tiempo agotado");
      const page = await read(offset, brand.id);
      if (!page) {
        if (failures >= MAX_FAILURES) return done(brand.id, "el puente dejó de contestar");
        break;
      }
      for (const part of mlPartsOf(page, brand.name)) byId.set(part.sourceId, part);
      if ((page.results?.length ?? 0) < PAGE_SIZE || offset + PAGE_SIZE >= (page.paging?.total ?? 0)) break;
    }
  }
  return done(null, null);
}
