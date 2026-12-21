// El relevamiento de repuestos (sync_autos_parts.ts): seis búsquedas por modelo en Mercado Libre
// Uruguay a través del puente del 104 (`:9656`), el mismo que usan autos, sillas y alquileres.
//
// El puente castiga a TODOS sus consumidores diez minutos ante un 429 (docs/app/AUTOS.md), así que
// este job pide de a uno, con pausa, con tope de reloj, y se corta a los tres pedidos sin respuesta
// en vez de insistir. Un modelo se guarda sólo si sus seis búsquedas contestaron: un modelo a medias
// parecería no tener repuestos cuando lo que no tuvo fue respuesta.
import { fetchJson } from "../rentals/net";
import {
  CAR_PARTS, LEGACY_PART_KEYS, ROOT, PART_INDEX_MIN_PARTS, partTitleMatches, partsModelTokens, summarizePart,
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
 * Un modelo cuya lectura no se pudo guardar espera esto antes de volver a la cola. Sin la espera su fecha
 * no cambia y encabeza todas las corridas: del 21/12/2026 para atrás, cuatro modelos así se llevaban la
 * mitad de las búsquedas de cada una.
 */
export const PARTS_HOLD_DAYS = 3;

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
 * Una página vale como lectura sólo si trae su lista de resultados y, si trae algo, una categoría
 * aplicada: una respuesta degradada del puente leída como "cero ofertas" dejaría al modelo sin
 * repuestos dos semanas. Cuando en la categoría fina de la pieza no hay nada, Mercado Libre contesta
 * con una que la contiene (medido el 21/12/2026 con el kit de distribución del WR-V, la GLE y la Serie
 * 5): también vale, porque `partTitleMatches` exige la pieza y el modelo en el título. Una pieza que ya
 * se busca en la categoría raíz no se puede ampliar, así que otra categoría ahí sí es una falla.
 */
function pageIsReading(page: MlPartsPage | null, category: string): page is MlPartsPage {
  if (!page || !Array.isArray(page.results)) return false;
  if (!page.results.length) return true;
  const applied = (page.filters ?? []).find(filter => filter.id === "category")?.values?.map(value => value.id) ?? [];
  return category === ROOT ? applied.includes(category) : applied.length > 0;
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

/** Modelos en espera: slug → cuándo se intentó la lectura que no se pudo guardar. */
export type PartsHolds = Record<string, string>;

/** Las esperas que siguen vigentes; una fecha ilegible no retiene a nadie. */
export function activeHolds(held: PartsHolds, now: Date): PartsHolds {
  const cutoff = now.getTime() - PARTS_HOLD_DAYS * 86_400_000;
  return Object.fromEntries(Object.entries(held).filter(([, at]) => Date.parse(at) > cutoff));
}

export function planPartsTargets(
  models: readonly CarPartsTarget[],
  previous: ReadonlyMap<string, CarPartsRecord>,
  now: Date,
  maxAgeDays = PARTS_MAX_AGE_DAYS,
  held: PartsHolds = {},
): CarPartsTarget[] {
  const cutoff = now.getTime() - maxAgeDays * 86_400_000;
  const readAt = (slug: string): number => {
    const time = Date.parse(previous.get(slug)?.readAt ?? "");
    return Number.isFinite(time) ? time : -Infinity;
  };
  // Un modelo nunca leído o con un registro de la versión 1 no tiene calificación, y uno leído con filtros
  // de títulos viejos la tiene mal: van primero, aunque sean recientes, y entre ellos el que más avisos
  // tiene, que es el que más gente mira.
  const ungraded = (slug: string): boolean => {
    const record = previous.get(slug);
    return record?.version !== 2 || (record.filterRev ?? 0) < PARTS_FILTER_REV;
  };
  const waiting = activeHolds(held, now);
  return models
    .filter(model => !(model.marketSlug in waiting))
    .filter(model => ungraded(model.marketSlug) || readAt(model.marketSlug) < cutoff)
    .sort((a, b) => {
      const first = Number(ungraded(b.marketSlug)) - Number(ungraded(a.marketSlug));
      if (first) return first;
      return ungraded(a.marketSlug)
        ? b.adverts - a.adverts
        : readAt(a.marketSlug) - readAt(b.marketSlug) || b.adverts - a.adverts;
    });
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
): Promise<{ records: CarPartsRecord[]; refused: string[]; requests: number; note: string | null }> {
  const fetchPage: PartsPageFetcher = options.fetchPage
    ?? (url => fetchJson<MlPartsPage>(url, { timeoutMs: 45_000, retries: 0, unthrottled: true }));
  const started = Date.now();
  const records: CarPartsRecord[] = [];
  // Un modelo rechazado se confirma cuando el puente vuelve a contestar bien: si lo que falló fue el
  // puente, el modelo no tiene la culpa y no espera.
  const refused: string[] = [];
  let unconfirmed: string[] = [];
  let requests = 0;
  let failures = 0;
  let answered = 0;
  const finish = (note: string | null) => ({ records, refused, requests, note });
  const outOfTime = (): boolean => Date.now() - started >= options.maxDurationMs;
  for (const target of targets) {
    const pages = new Map<CarPart["key"], MlPartsPage>();
    for (const part of CAR_PARTS) {
      // Una falla se reintenta una vez; a la segunda se deja el modelo, porque sin sus 16 piezas no se
      // guarda y las búsquedas que faltan serían en vano.
      for (let attempt = 0; attempt < 2 && !pages.has(part.key); attempt++) {
        // El reloj se mira en cada pedido: un modelo con el puente colgado puede tardar minutos.
        if (outOfTime()) return finish("presupuesto agotado");
        if (requests > 0 && options.gapMs > 0) await sleep(options.gapMs);
        const page = await fetchPage(partsSearchUrl(part, target.brand, target.model, options.apiBase));
        requests++;
        if (pageIsReading(page, part.category)) {
          failures = 0;
          answered++;
          refused.push(...unconfirmed);
          unconfirmed = [];
          pages.set(part.key, page);
        } else if (++failures >= MAX_CONSECUTIVE_FAILURES) {
          return finish("puente sin respuesta");
        }
      }
      if (!pages.has(part.key)) {
        unconfirmed.push(target.marketSlug);
        break;
      }
    }
    if (pages.size === CAR_PARTS.length) records.push(recordFrom(target, pages, options.usdUyu, options.now.toISOString()));
  }
  if (requests > 0 && !answered) return finish("puente sin respuesta");
  refused.push(...unconfirmed);
  return finish(null);
}
