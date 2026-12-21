// El relevamiento de repuestos (sync_autos_parts.ts): seis búsquedas por modelo en Mercado Libre
// Uruguay a través del puente del 104 (`:9656`), el mismo que usan autos, sillas y alquileres.
//
// El puente castiga a TODOS sus consumidores diez minutos ante un 429 (docs/app/AUTOS.md), así que
// este job pide de a uno, con pausa, con tope de reloj, y se corta a los tres pedidos sin respuesta
// en vez de insistir. Un modelo se guarda sólo si sus seis búsquedas contestaron: un modelo a medias
// parecería no tener repuestos cuando lo que no tuvo fue respuesta.
import { fetchJson } from "../rentals/net";
import {
  CAR_PARTS, LEGACY_PART_KEYS, PART_INDEX_MIN_PARTS, partTitleMatches, partsModelTokens, summarizePart,
  type CarPart, type CarPartOffer, type CarPartRead, type CarPartsRecord,
} from "./repuestos";
import { partYearRange } from "./repuestosYears";
import { mlCarsApiBase } from "./sources/mercadolibre";
import { fold } from "./normalize";

export interface CarPartsTarget {
  marketSlug: string;
  brand: string;
  model: string;
  adverts: number;
  /** Los otros modelos de la misma marca: un título que nombra uno más largo no es de este. */
  siblings?: string[];
}

export interface MlPartResult {
  id?: string;
  title?: string;
  condition?: string;
  price?: { amount?: number; currency?: string };
  seller?: { id?: number; name?: string };
}

export interface MlPartsPage {
  paging?: { total?: number };
  filters?: Array<{ id?: string; values?: Array<{ id?: string }> }>;
  results?: MlPartResult[];
}

export type PartsPageFetcher = (url: string) => Promise<MlPartsPage | null>;

/** Un modelo leído hace menos que esto no se relee: el precio de un repuesto no se mueve en días. */
export const PARTS_MAX_AGE_DAYS = 14;
/**
 * Subir este número cuando un filtro de títulos de `CAR_PARTS` cambia lo que cuenta: el registro guarda
 * ofertas sin título, así que lo leído con el filtro viejo sólo se corrige releyéndolo, y se relee primero.
 * 1 = 21/12/2026 (el motor de arranque dejó de contar lo de la llave).
 */
export const PARTS_FILTER_REV = 1;
const MAX_CONSECUTIVE_FAILURES = 3;

/**
 * El hueco del puente :9656 es de :11 a :21 (entre movilidad-horaria y sillas-horaria), y el cron
 * dispara a las :11. pm2 también ejecuta la app al registrarla o recrearla en un deploy, a cualquier
 * minuto: fuera de :11-:13 la corrida sale sin leer, así nunca pisa a otro consumidor del puente.
 */
export function bridgeWindowOpen(now: Date): boolean {
  const minute = now.getUTCMinutes();
  return minute >= 11 && minute <= 13;
}

/**
 * Una página vale como lectura sólo si trae su lista de resultados y, si trae algo, la categoría que
 * se pidió aplicada. Una respuesta degradada del puente leída como "cero ofertas" dejaría al modelo
 * sin repuestos dos semanas; una sin categoría cotizaría un filtro de aire como filtro de aceite.
 */
function pageIsReading(page: MlPartsPage | null, category: string): page is MlPartsPage {
  if (!page || !Array.isArray(page.results)) return false;
  if (!page.results.length) return true;
  const applied = (page.filters ?? []).find(filter => filter.id === "category")?.values?.map(value => value.id) ?? [];
  return applied.includes(category);
}

const legacyKeys = new Set<string>(LEGACY_PART_KEYS);
const legacyPriced = (record: CarPartsRecord): number => record.parts.filter(part => legacyKeys.has(part.key)).length;

const piecesWithOffers = (record: CarPartsRecord): number => (record.reads ?? []).filter(read => read.offers.length > 0).length;

/**
 * Una lectura flaca no pisa una buena: si antes había índice y ahora no, se conserva lo anterior (contando
 * sólo las seis piezas del índice viejo, que es lo que lee el asesor); y
 * entre dos lecturas v2, una con menos de la mitad de piezas con oferta que la anterior tampoco.
 */
export function shouldReplacePartsRecord(previous: CarPartsRecord | undefined, next: CarPartsRecord): boolean {
  if (!previous) return true;
  if (legacyPriced(previous) >= PART_INDEX_MIN_PARTS && legacyPriced(next) < PART_INDEX_MIN_PARTS) return false;
  if (previous.version === 2 && next.version === 2 && piecesWithOffers(next) * 2 < piecesWithOffers(previous)) return false;
  return true;
}

const searchWords = (text: string): string => text.replace(/[^\p{L}\p{N}.]+/gu, " ").trim();

export function partsSearchUrl(part: CarPart, brand: string, model: string, apiBase = mlCarsApiBase()): string {
  const params = new URLSearchParams({
    country: "UY",
    limit: "50",
    q: `${part.query} ${searchWords(brand)} ${searchWords(model)}`.replace(/\s+/g, " ").trim(),
    category: part.category,
  });
  return `${apiBase}/search?${params}`;
}

export function planPartsTargets(
  models: readonly CarPartsTarget[],
  previous: ReadonlyMap<string, CarPartsRecord>,
  now: Date,
  maxAgeDays = PARTS_MAX_AGE_DAYS,
): CarPartsTarget[] {
  const cutoff = now.getTime() - maxAgeDays * 86_400_000;
  const readAt = (slug: string): number => {
    const time = Date.parse(previous.get(slug)?.readAt ?? "");
    return Number.isFinite(time) ? time : -Infinity;
  };
  // Un registro de la versión 1 no tiene las ofertas que califican al modelo, y uno leído con filtros de
  // títulos viejos las tiene mal: se releen primero, aunque sean recientes, así la corrección cubre todo el
  // catálogo en días y no en dos semanas.
  const stale = (slug: string): boolean => {
    const record = previous.get(slug);
    return record !== undefined && (record.version !== 2 || (record.filterRev ?? 0) < PARTS_FILTER_REV);
  };
  return models
    .filter(model => stale(model.marketSlug) || readAt(model.marketSlug) < cutoff)
    .sort((a, b) => Number(stale(b.marketSlug)) - Number(stale(a.marketSlug))
      || readAt(a.marketSlug) - readAt(b.marketSlug) || b.adverts - a.adverts);
}

const isUsed = (condition: string | undefined): boolean => /usad|used/.test(fold(condition ?? ""));

function recordFrom(target: CarPartsTarget, pages: ReadonlyMap<CarPart["key"], MlPartsPage>, usdUyu: number, readAt: string): CarPartsRecord {
  const tokens = partsModelTokens(target.brand, target.model, target.siblings ?? []);
  // Los números del modelo ("2008", "208", "3008") no son años del repuesto.
  const modelNumbers = tokens.model.filter(word => /^\d+$/.test(word));
  // Los de los otros modelos de la marca ("2008" y "3008" para un 208) tampoco, salvo en un rango explícito.
  const otherNumbers = (target.siblings ?? [])
    .flatMap(name => fold(name).split(/[^a-z0-9]+/))
    .filter(word => /^\d+$/.test(word) && !modelNumbers.includes(word));
  const maxYear = new Date(readAt).getUTCFullYear() + 1;
  const parts: CarPartsRecord["parts"] = [];
  const reads: CarPartRead[] = [];
  for (const part of CAR_PARTS) {
    const seen = new Set<string>();
    const prices: number[] = [];
    const sellers: string[] = [];
    const offers: CarPartOffer[] = [];
    const page = pages.get(part.key);
    for (const result of page?.results ?? []) {
      const id = String(result.id ?? "");
      const amount = Number(result.price?.amount);
      const currency = String(result.price?.currency ?? "").toUpperCase();
      if (!id || seen.has(id) || !(amount > 0) || isUsed(result.condition)) continue;
      if (currency !== "UYU" && currency !== "USD") continue;
      if (!partTitleMatches(String(result.title ?? ""), tokens, part)) continue;
      seen.add(id);
      const uyu = currency === "USD" ? amount * usdUyu : amount;
      // Sin vendedor identificado, todas cuentan como uno: si no, el mínimo de dos vendedores no mide nada.
      const seller = String(result.seller?.id ?? result.seller?.name ?? "?");
      prices.push(uyu);
      sellers.push(seller);
      const range = partYearRange(String(result.title ?? ""), maxYear, modelNumbers, otherNumbers);
      offers.push({ uyu: Math.round(uyu), seller, from: range?.from ?? null, to: range?.to ?? null, years: !!range });
    }
    const summary = summarizePart(prices, sellers);
    if (summary) parts.push({ key: part.key, ...summary });
    if (page) {
      const read = page.results?.length ?? 0;
      const reported = Number(page.paging?.total);
      const total = page.paging?.total !== undefined && page.paging?.total !== null && Number.isFinite(reported) ? Math.max(reported, read) : null;
      reads.push({ key: part.key, total, read, offers });
    }
  }
  return { marketSlug: target.marketSlug, brand: target.brand, model: target.model, readAt, parts, version: 2, reads, filterRev: PARTS_FILTER_REV };
}

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export async function harvestParts(
  targets: readonly CarPartsTarget[],
  options: { usdUyu: number; gapMs: number; maxDurationMs: number; now: Date; fetchPage?: PartsPageFetcher; apiBase?: string },
): Promise<{ records: CarPartsRecord[]; requests: number; note: string | null }> {
  const fetchPage: PartsPageFetcher = options.fetchPage
    ?? (url => fetchJson<MlPartsPage>(url, { timeoutMs: 45_000, retries: 0, unthrottled: true }));
  const started = Date.now();
  const records: CarPartsRecord[] = [];
  let requests = 0;
  let failures = 0;
  for (const target of targets) {
    if (Date.now() - started >= options.maxDurationMs) return { records, requests, note: "presupuesto agotado" };
    const pages = new Map<CarPart["key"], MlPartsPage>();
    for (const part of CAR_PARTS) {
      // El reloj se mira en cada pedido: un modelo con el puente colgado puede tardar minutos.
      if (Date.now() - started >= options.maxDurationMs) return { records, requests, note: "presupuesto agotado" };
      if (requests > 0 && options.gapMs > 0) await sleep(options.gapMs);
      const page = await fetchPage(partsSearchUrl(part, target.brand, target.model, options.apiBase));
      requests++;
      if (!pageIsReading(page, part.category)) {
        if (++failures >= MAX_CONSECUTIVE_FAILURES) return { records, requests, note: "puente sin respuesta" };
        continue;
      }
      failures = 0;
      pages.set(part.key, page);
    }
    if (pages.size === CAR_PARTS.length) records.push(recordFrom(target, pages, options.usdUyu, options.now.toISOString()));
  }
  return { records, requests, note: null };
}
