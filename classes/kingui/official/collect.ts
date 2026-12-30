// La parte con red del contraste con las páginas oficiales: bajar la página de cada beneficio que
// nombran las ofertas de Tengui, resolver los enlaces de Maps que publica el emisor y geocodificar
// las direcciones que no traen punto. Las reglas viven en `verify.ts` (puro); esto sólo junta la
// evidencia.
//
// Medido el 21/12/2026: 176 fichas de Club El País, 280 de BBVA y ~220 de Santander, todas 200, y
// la página única de Scotiabank. Cada sitio se lee de a una página por segundo y los tres sitios a la
// vez: unos 5 minutos por corrida, una vez por día. Una página que no se pudo leer queda en null: no
// confirma ni descarta ningún local.
//
// Los enlaces resueltos y las geocodificaciones se guardan entre corridas (`OfficialCache`, en el
// snapshot): un enlace corto de Maps no cambia de punto, y cada geocodificación cuesta.
import axios from "axios";
import { fetchScotiabankRecords, type ScotiabankRecord } from "../../bankbenefits/scotiabank";
import { robotsAllows } from "../../bankosbrands/site";
import { geocodeBranch } from "../../bcuregistry/geocode";
import type { GeocodeFetch } from "../../rentals/facebookGeocode";
import { askGeocoder } from "../../rentals/facebookGeocode";
import type { KinguiBrand } from "../types";
import { isBbvaBank, isBbvaListingUrl, parseBbvaListing } from "./bbva";
import { isClubElPaisBank, isClubElPaisListingUrl, parseClubElPaisListing } from "./clubelpais";
import { isSantanderBank, isSantanderListingUrl, parseSantanderListing, inUruguay } from "./santander";
import { isScotiabankBank, scotiabankListingKey, scotiabankListings } from "./scotiabank";
import type { LatLng, OfficialListing } from "./types";
import { geocodeKey, placesToGeocode, type BankosLocations, type OfficialEvidence } from "./verify";

const BOT_UA = "CambioUruguayBot/1.0 (+https://cambio-uruguay.com)";
/**
 * BBVA contesta 403 a cualquier agente que diga «bot», robots.txt incluido (medido 21/12/2026), y su
 * robots.txt permite todo salvo `*.content.html`. Se lee con un agente de navegador y una cabecera
 * propia que nos identifica en sus registros: la excepción de `classes/stores/net.ts`.
 */
const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const BOT_HEADER = { "x-cambio-uruguay-bot": "CambioUruguayBot/1.0 (+https://cambio-uruguay.com/descuentos-con-tarjeta-uruguay)" };

const PAUSE_MS = 900;
/** Pedidos seguidos sin respuesta de Google con los que se deja de preguntar en esta corrida. */
const GOOGLE_OUTAGE = 5;
/** Cuánto vale lo guardado: un punto, cuatro meses; un «no se pudo», dos semanas. */
const HIT_TTL_DAYS = 120;
const MISS_TTL_DAYS = 14;

export interface PageReader {
  /** Emisor, con el id del sitio. */
  bankId: string;
  /** ¿Esta oferta (emisor del snapshot + URL) es una página que este lector sabe leer? */
  accepts(offerBankId: string, url: string | null): boolean;
  parse(html: string, url: string): OfficialListing | null;
  headers: Record<string, string>;
  /** Tope de páginas por corrida: el doble de las medidas, para que una lista que crece no alargue la corrida sin fin. */
  maxPages: number;
}

export const PAGE_READERS: readonly PageReader[] = [
  {
    bankId: "clubelpais",
    accepts: (bank, url) => isClubElPaisBank(bank) && isClubElPaisListingUrl(url),
    parse: parseClubElPaisListing,
    headers: { "User-Agent": BOT_UA },
    maxPages: 400,
  },
  {
    bankId: "bbva",
    accepts: (bank, url) => isBbvaBank(bank) && isBbvaListingUrl(url),
    parse: parseBbvaListing,
    headers: { "User-Agent": BROWSER_UA, ...BOT_HEADER },
    maxPages: 600,
  },
  {
    bankId: "santander",
    accepts: (bank, url) => isSantanderBank(bank) && isSantanderListingUrl(url),
    parse: parseSantanderListing,
    headers: { "User-Agent": BOT_UA },
    maxPages: 500,
  },
];

/** Las páginas que se saben leer, una vez cada una, agrupadas por lector. */
export function officialUrls(
  brands: readonly KinguiBrand[],
  readers: readonly PageReader[] = PAGE_READERS,
): Map<PageReader, string[]> {
  const out = new Map<PageReader, Set<string>>();
  for (const brand of brands) {
    for (const offer of brand.offers) {
      const reader = readers.find((r) => r.accepts(offer.bankId, offer.termsUrl));
      if (!reader) continue;
      const set = out.get(reader) ?? new Set<string>();
      set.add(offer.termsUrl!);
      out.set(reader, set);
    }
  }
  return new Map([...out].map(([reader, urls]) => [reader, [...urls].slice(0, reader.maxPages)]));
}

export type ListingFetch = (url: string, headers: Record<string, string>) => Promise<string | null>;

export const fetchListingHtml: ListingFetch = async (url, headers) => {
  try {
    const response = await axios.get<string>(url, {
      timeout: 20_000,
      responseType: "text",
      maxRedirects: 3,
      headers: { Accept: "text/html", ...headers },
      validateStatus: (status) => status === 200,
    });
    return typeof response.data === "string" ? response.data : null;
  } catch {
    return null;
  }
};

/**
 * robots.txt del sitio: null si no contestó (no sabemos qué dice: no se lee el sitio). Un 404 es «no
 * prohíbe nada».
 */
async function robotsOf(origin: string, headers: Record<string, string>): Promise<string | null> {
  try {
    const response = await axios.get<string>(`${origin}/robots.txt`, {
      timeout: 15_000,
      responseType: "text",
      headers: { Accept: "text/plain", ...headers },
      validateStatus: (status) => status < 500,
    });
    if (response.status >= 400) return "";
    return typeof response.data === "string" ? response.data : "";
  } catch {
    return null;
  }
}
export type RobotsFetch = (origin: string, headers: Record<string, string>) => Promise<string | null>;

/** El punto de un enlace de Google Maps ya expandido: el del lugar (`!3d…!4d…`), si no el del encuadre. */
export function pointOfMapsUrl(url: string): LatLng | null {
  const decoded = decodeURIComponent(url);
  const place = decoded.match(/!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,2}\.\d+)/);
  const view = decoded.match(/@(-?\d{1,2}\.\d+),(-?\d{1,2}\.\d+)/);
  const query = decoded.match(/[?&](?:q|query|ll|destination)=(-?\d{1,2}\.\d+),\s*(-?\d{1,2}\.\d+)/);
  const hit = place ?? query ?? view;
  if (!hit) return null;
  const point = { lat: Number(hit[1]), lng: Number(hit[2]) };
  return inUruguay(point) ? point : null;
}

export type LinkResolve = (url: string) => Promise<LatLng | null>;

/**
 * Sigue un enlace corto de Maps (`maps.app.goo.gl`, `goo.gl/maps`) hasta la URL larga, SIN pedir la
 * página de Google: sólo se leen las cabeceras `Location`, que ya traen el punto. null si el enlace no
 * lleva a un punto; un error si no contestó.
 */
export const resolveMapsLink: LinkResolve = async (url) => {
  let current = url;
  for (let hop = 0; hop < 4; hop++) {
    const direct = pointOfMapsUrl(current);
    if (direct) return direct;
    if (!/^https:\/\/(maps\.app\.goo\.gl|goo\.gl)\//i.test(current)) return null;
    try {
      const response = await axios.get(current, {
        timeout: 15_000,
        maxRedirects: 0,
        responseType: "text",
        headers: { "User-Agent": BOT_UA },
        validateStatus: (status) => status >= 300 && status < 400,
      });
      const next = response.headers?.location;
      if (typeof next !== "string" || !next) return null;
      current = new URL(next, current).toString();
    } catch (error) {
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      if (status === 404 || status === 410 || (status && status < 300)) return null;
      throw error;
    }
  }
  return pointOfMapsUrl(current);
};

interface CachedPoint {
  /** [lat, lng], o null = se intentó y no se pudo. */
  p: [number, number] | null;
  at: string;
}

/**
 * Google no contestó: no es «no se encontró». Un punto vencido sigue sirviendo, con su fecha vieja, y se
 * vuelve a preguntar en la corrida que viene.
 */
function keepOld(old: CachedPoint | undefined, points: Map<string, LatLng | null>, cache: Record<string, CachedPoint>, key: string): void {
  if (!old?.p) return;
  points.set(key, toLatLng(old));
  cache[key] = old;
}

/** Lo que se guarda entre corridas. */
export interface OfficialCache {
  links: Record<string, CachedPoint>;
  geocodes: Record<string, CachedPoint>;
}

function fresh(entry: CachedPoint | undefined, now: Date): entry is CachedPoint {
  if (!entry) return false;
  const ageDays = (now.getTime() - Date.parse(entry.at)) / 86_400_000;
  return Number.isFinite(ageDays) && ageDays <= (entry.p ? HIT_TTL_DAYS : MISS_TTL_DAYS);
}

const toLatLng = (entry: CachedPoint): LatLng | null => (entry.p ? { lat: entry.p[0], lng: entry.p[1] } : null);
const toCached = (point: LatLng | null, at: string): CachedPoint => ({ p: point ? [point.lat, point.lng] : null, at });

export interface CollectReport {
  /** Por lector: páginas pedidas, leídas y si robots.txt lo impidió. */
  pages: Record<string, { requested: number; read: number; blocked?: string }>;
  scotiabank: { records: number; listings: number; error?: string };
  links: { cached: number; resolved: number; failed: number };
  geocodes: { cached: number; asked: number; found: number };
}

export interface CollectOptions {
  bankos?: BankosLocations;
  fetchHtml?: ListingFetch;
  fetchRobots?: RobotsFetch;
  fetchScotiabank?: () => Promise<ScotiabankRecord[]>;
  resolveLink?: LinkResolve;
  geocode?: GeocodeFetch;
  pauseMs?: number;
  cache?: Partial<OfficialCache> | null;
  readers?: readonly PageReader[];
  now?: Date;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** El día de hoy en Uruguay (UTC−3), como AAAA-MM-DD. */
const uruguayDay = (now: Date) => new Date(now.getTime() - 3 * 3_600_000).toISOString().slice(0, 10);

export async function collectOfficialEvidence(
  brands: readonly KinguiBrand[],
  options: CollectOptions = {},
): Promise<{ evidence: OfficialEvidence; cache: OfficialCache; report: CollectReport }> {
  const now = options.now ?? new Date();
  const at = now.toISOString();
  const fetchHtml = options.fetchHtml ?? fetchListingHtml;
  const fetchRobots = options.fetchRobots ?? robotsOf;
  const pauseMs = options.pauseMs ?? PAUSE_MS;
  const report: CollectReport = {
    pages: {},
    scotiabank: { records: 0, listings: 0 },
    links: { cached: 0, resolved: 0, failed: 0 },
    geocodes: { cached: 0, asked: 0, found: 0 },
  };
  const listings = new Map<string, OfficialListing | null>();

  // Un sitio por vez de a una página; los sitios entre sí, a la vez.
  await Promise.all(
    [...officialUrls(brands, options.readers)].map(async ([reader, urls]) => {
      const stats = (report.pages[reader.bankId] = { requested: urls.length, read: 0 } as CollectReport["pages"][string]);
      const origin = new URL(urls[0]!).origin;
      const robots = await fetchRobots(origin, reader.headers);
      if (robots === null) {
        stats.blocked = "robots.txt no contestó";
        return;
      }
      for (const [i, url] of urls.entries()) {
        if (!robotsAllows(robots, new URL(url).pathname)) {
          stats.blocked = "robots.txt no lo permite";
          continue;
        }
        if (i && pauseMs) await sleep(pauseMs);
        const html = await fetchHtml(url, reader.headers);
        const listing = html ? reader.parse(html, url) : null;
        if (listing) stats.read++;
        listings.set(url, listing);
      }
    }),
  );

  // Scotiabank: una sola página, cruzada por nombre.
  const scotiaBrands = brands.filter((brand) => brand.offers.some((offer) => isScotiabankBank(offer.bankId)));
  if (scotiaBrands.length) {
    try {
      const records = await (options.fetchScotiabank ?? fetchScotiabankRecords)();
      report.scotiabank.records = records.length;
      const byName = scotiabankListings(records, uruguayDay(now));
      for (const brand of scotiaBrands) {
        const key = scotiabankListingKey(brand.name);
        const listing = byName.get(key);
        if (!listing) continue;
        listings.set(key, listing);
        report.scotiabank.listings++;
      }
    } catch (error: any) {
      report.scotiabank.error = String(error?.message || error).slice(0, 200);
    }
  }

  // Enlaces de Maps del emisor → su punto.
  const cache: OfficialCache = { links: {}, geocodes: {} };
  const links = new Map<string, LatLng | null>();
  const wanted = new Set<string>();
  for (const listing of listings.values()) {
    for (const site of listing?.sites ?? []) if (site.mapsLink && !site.point) wanted.add(site.mapsLink);
  }
  let silent = 0;
  for (const link of wanted) {
    const cached = options.cache?.links?.[link];
    if (fresh(cached, now)) {
      report.links.cached++;
      links.set(link, toLatLng(cached));
      cache.links[link] = cached;
      continue;
    }
    const point = silent < GOOGLE_OUTAGE ? await (options.resolveLink ?? resolveMapsLink)(link).catch(() => undefined) : undefined;
    if (point) report.links.resolved++;
    else report.links.failed++;
    if (point === undefined) {
      silent++;
      keepOld(cached, links, cache.links, link);
      continue;
    }
    silent = 0;
    links.set(link, point);
    cache.links[link] = toCached(point, at);
    if (pauseMs) await sleep(Math.min(pauseMs, 300));
  }

  // Direcciones sin punto → geocodificadas.
  const geocodes = new Map<string, LatLng | null>();
  let asked = 0;
  silent = 0;
  for (const { place, department } of placesToGeocode(brands, { listings, links }, options.bankos)) {
    const key = geocodeKey(place, department);
    const cached = options.cache?.geocodes?.[key];
    if (fresh(cached, now)) {
      report.geocodes.cached++;
      geocodes.set(key, toLatLng(cached));
      cache.geocodes[key] = cached;
      continue;
    }
    if (silent >= GOOGLE_OUTAGE) {
      keepOld(cached, geocodes, cache.geocodes, key);
      continue;
    }
    asked++;
    const answer = await geocodeBranch(place, "", department ?? "", options.geocode ?? askGeocoder).catch(() => null);
    if (!answer) {
      silent++;
      keepOld(cached, geocodes, cache.geocodes, key);
      continue;
    }
    silent = 0;
    const { point } = answer;
    const value = point ? { lat: point.latitude, lng: point.longitude } : null;
    if (value) report.geocodes.found++;
    geocodes.set(key, value);
    cache.geocodes[key] = toCached(value, at);
  }
  report.geocodes.asked = asked;

  return { evidence: { listings, geocodes, links }, cache, report };
}
