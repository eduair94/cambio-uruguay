// InfoCasas temporary rentals ("alquiler temporal"), the summer half of the yield estimate.
//
// The same Next.js `__NEXT_DATA__` blob the rental and sale readers use. Each temporary advert
// carries a `seasons` array with the owner's price for named periods ("Enero", "Primera Quincena
// Enero", "Réveillon", "Febrero"…), each with its own dates and currency. That is the data the
// InfoCasas report of November 2026 used ("¿cuántos eneros?"), so reading it is how our figures can
// be checked against theirs.
//
// Rules this file must not break:
//   * robots.txt disallows `/alquiler-temporal/*-y-*`: no combined filters, no Treinta y Tres slug.
//   * a period price is the advert's own figure for that period. A period priced "per day" is never
//     multiplied into a month, and an amount the advert gives in pesos is not converted.
//   * placeholders (US$ 1) and typos (a 13-day Réveillon at 1/30 of the same home's January) are
//     common: a period cheaper per day than half the advert's own January is dropped here, and
//     the cohort band in estimate.ts removes the rest.
import { fetchText, sleep } from "../rentals/net";
import { canonicalDepartment, flatten, parseCurrency } from "../rentals/normalize";
import { rentalDescription } from "../rentals/details";
import { extractNextData } from "../rentals/sources/infocasas";
import { SEASON_KEYS, type HousingType, type SeasonKey, type SeasonalPrice, type SeasonalRentalListing } from "./types";

const ORIGIN = "https://www.infocasas.com.uy";
const USER_AGENT = "CambioUruguayBot/1.0 (+https://cambio-uruguay.com; property price index; contact via site)";
/** Where temporary rentals exist in volume (measured 2026-12-06: Maldonado 17.517, Canelones ~150, Montevideo 38). */
export const SEASONAL_DEPARTMENTS = ["Maldonado", "Rocha", "Canelones", "Colonia", "Montevideo"] as const;
const TYPES = { apartamentos: "apartamento", casas: "casa" } as const;
type TypeSlug = keyof typeof TYPES;
const SEASON_SET = new Set<string>(SEASON_KEYS);
const DAY = 86_400_000;

interface SourceSeason {
  slug?: unknown;
  days_amount?: unknown;
  date_begin?: unknown;
  date_end?: unknown;
  rental_data?: { price?: unknown; currency?: { name?: unknown } | null } | null;
}

export interface InfoCasasSeasonalRow {
  id?: unknown;
  operation_type_id?: unknown;
  title?: unknown;
  link?: unknown;
  active?: unknown;
  deleted?: unknown;
  property_type?: { name?: unknown } | null;
  bedrooms?: unknown;
  bathrooms?: unknown;
  m2?: unknown;
  m2Built?: unknown;
  guests?: unknown;
  seasons?: unknown;
  owner?: { name?: unknown } | null;
  locations?: {
    state?: Array<{ name?: unknown }> | null;
    city?: Array<{ name?: unknown }> | null;
    neighbourhood?: Array<{ name?: unknown }> | null;
  } | null;
}

function number(value: unknown): number | null {
  if (value === null || value === undefined || value === "" || typeof value === "boolean") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function count(value: unknown, minimum: number, maximum: number): number | null {
  const parsed = number(value);
  return parsed !== null && Number.isInteger(parsed) && parsed >= minimum && parsed <= maximum ? parsed : null;
}

function isoDay(value: unknown): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value ? value : null;
}

/** robots.txt: `/alquiler-temporal/*-y-*` is disallowed. */
export function seasonalPageUrl(type: TypeSlug, department: string, page: number): string {
  if (!(type in TYPES) || !Number.isInteger(page) || page < 1) throw new Error("invalid seasonal page");
  if (!SEASONAL_DEPARTMENTS.includes(department as (typeof SEASONAL_DEPARTMENTS)[number])) throw new Error("unsupported seasonal department");
  const path = `/alquiler-temporal/${type}/${flatten(department).replace(/\s+/g, "-")}${page > 1 ? `/pagina${page}` : ""}`;
  if (/-y-/.test(path)) throw new Error("robots.txt forbids combined filters");
  return `${ORIGIN}${path}?order=3`;
}

/**
 * The advert's own period prices that are current: a period that ended more than ~11 months ago
 * describes a summer that already happened twice. When a key repeats (two summers), the newest wins.
 */
export function readSeasons(raw: unknown, now: Date): SeasonalPrice[] {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<SeasonKey, SeasonalPrice>();
  for (const item of raw as SourceSeason[]) {
    const key = String(item?.slug ?? "");
    if (!SEASON_SET.has(key)) continue;
    const days = count(item.days_amount, 1, 62);
    const begins = isoDay(item.date_begin), ends = isoDay(item.date_end);
    const amount = number(item.rental_data?.price);
    if (days === null || !begins || !ends || amount === null) continue;
    if (parseCurrency(String(item.rental_data?.currency?.name ?? "")) !== "USD") continue;
    // A placeholder or a per-night figure typed in the period field. US$ 40 a day is below any
    // real summer home on the coast; the cohort band catches what passes this floor.
    if (amount < days * 40 || amount > 1_000_000) continue;
    const endsAt = Date.parse(`${ends}T00:00:00.000Z`);
    if (endsAt < now.getTime() - 330 * DAY || Date.parse(`${begins}T00:00:00.000Z`) > now.getTime() + 400 * DAY) continue;
    const previous = byKey.get(key as SeasonKey);
    if (!previous || previous.begins < begins) byKey.set(key as SeasonKey, { key: key as SeasonKey, days, usd: Math.round(amount), begins });
  }
  const seasons = [...byKey.values()];
  const january = januaryOf(seasons);
  if (january === null) return seasons.sort((a, b) => a.begins.localeCompare(b.begins));
  // Another period cheaper per day than half the same home's January is a typo, not a discount:
  // measured 2026-12-06, a chalet asked US$ 24.800 for January and "US$ 800" for Réveillon.
  const januaryDaily = january / 31;
  return seasons.filter(season => season.key.endsWith("enero") || season.usd / season.days >= januaryDaily * 0.5)
    .sort((a, b) => a.begins.localeCompare(b.begins));
}

/** The whole of January: its own "Enero" price, else both fortnights the advert priced. */
export function januaryOf(seasons: readonly SeasonalPrice[]): number | null {
  const whole = seasons.find(season => season.key === "enero");
  if (whole) return whole.usd;
  const first = seasons.find(season => season.key === "pqenero"), second = seasons.find(season => season.key === "sqenero");
  return first && second ? first.usd + second.usd : null;
}

export function februaryOf(seasons: readonly SeasonalPrice[]): number | null {
  const whole = seasons.find(season => season.key === "febrero");
  if (whole) return whole.usd;
  const first = seasons.find(season => season.key === "pqfebrero"), second = seasons.find(season => season.key === "sqfebrero");
  return first && second ? first.usd + second.usd : null;
}

export function toSeasonalListing(row: InfoCasasSeasonalRow, readAt: string, now = new Date(readAt)): SeasonalRentalListing | null {
  // operation_type_id 4 is InfoCasas' "Alquiler temporal". Anything else reached us by accident.
  if (row.operation_type_id !== 4 && row.operation_type_id !== "4") return null;
  if (row.active === false || row.active === 0 || row.deleted === true || row.deleted === 1) return null;
  const id = String(row.id ?? "");
  if (!/^\d{1,18}$/.test(id)) return null;
  const sourceType = flatten(String(row.property_type?.name ?? ""));
  const propertyType: HousingType | null = sourceType === "apartamento" ? "apartamento" : sourceType === "casa" ? "casa" : null;
  if (!propertyType) return null;
  let url: URL;
  try {
    url = new URL(String(row.link ?? ""), ORIGIN);
    if (url.origin !== ORIGIN || url.pathname.split("/").filter(Boolean).pop() !== id) return null;
    url.search = ""; url.hash = "";
  } catch { return null; }
  const department = canonicalDepartment(String(row.locations?.state?.[0]?.name ?? ""));
  if (!department) return null;
  const seasons = readSeasons(row.seasons, now);
  if (!seasons.length) return null;
  // Same rule as the sale reader (propertyopportunities/sales.ts): the first neighbourhood node.
  const rawNeighborhood = rentalDescription(row.locations?.neighbourhood?.[0]?.name, 160);
  const neighborhood = flatten(rawNeighborhood) === flatten(department) ? "" : rawNeighborhood;
  const locality = rentalDescription(row.locations?.city?.[0]?.name, 160) || (department === "Montevideo" ? "Montevideo" : "");
  const built = number(row.m2Built), total = number(row.m2);
  const area = built !== null && built >= 15 && built <= 2000 ? built : total !== null && total >= 15 && total <= 2000 ? total : null;
  return {
    id: `seasonal:infocasas:${id}`, source: "infocasas", listingId: `infocasas:${id}`, url: url.href,
    sellerName: rentalDescription(row.owner?.name, 160).replace(/\s+/g, " "),
    department, locality, neighborhood, propertyType,
    bedrooms: count(row.bedrooms, 0, 20), bathrooms: count(row.bathrooms, 1, 20), area,
    guests: count(row.guests, 1, 60), seasons, lastSeen: new Date(readAt).toISOString(),
  };
}

interface SeasonalPage { rows: InfoCasasSeasonalRow[]; currentPage: number; lastPage: number; total: number; hasMorePages: boolean }

export function readSeasonalPage(html: string): SeasonalPage | null {
  const payload = extractNextData(html) as { props?: { pageProps?: { fetchResult?: { searchFast?: {
    data?: InfoCasasSeasonalRow[];
    paginatorInfo?: { currentPage?: unknown; lastPage?: unknown; total?: unknown; hasMorePages?: unknown };
  } } } } } | null;
  const search = payload?.props?.pageProps?.fetchResult?.searchFast;
  const paginator = search?.paginatorInfo;
  const currentPage = count(paginator?.currentPage, 1, 100_000), lastPage = count(paginator?.lastPage, 0, 100_000);
  const total = count(paginator?.total, 0, 10_000_000);
  if (!Array.isArray(search?.data) || currentPage === null || lastPage === null || total === null ||
    typeof paginator?.hasMorePages !== "boolean") return null;
  return { rows: search.data, currentPage, lastPage, total, hasMorePages: paginator.hasMorePages };
}

export interface SeasonalHarvestOptions {
  maxPages?: number;
  maxDurationMs?: number;
  pauseMs?: number;
  departments?: readonly string[];
  now?: () => Date;
  fetchPage?: (url: string) => Promise<string | null>;
  onProgress?: (pages: number, listings: number) => void;
}

export interface SeasonalHarvestResult {
  ok: boolean;
  readAt: string;
  listings: SeasonalRentalListing[];
  coverage: {
    pagesRead: number;
    pagesRequested: number;
    failedPages: number;
    capped: boolean;
    advertised: Record<string, number>;
  };
}

/**
 * Newest first, one list per department and housing type. A list ends at its last page, after three
 * pages that add no new advert (the portal repeats its deepest rows), or after four pages in a row
 * without a single current season (the old tail, adverts nobody priced for this summer).
 */
export async function harvestSeasonalInfoCasas(options: SeasonalHarvestOptions = {}): Promise<SeasonalHarvestResult> {
  const maxPages = Math.min(1500, Math.max(1, Math.floor(options.maxPages ?? 1500)));
  // Measured 2026-12-06 from the VPS: ~8 s a page (750 KB each, plus the per-host throttle of net.ts),
  // so Maldonado alone (835 pages) needs about two hours. Weekly, at night, alone on the portal.
  const maxDurationMs = Math.min(180 * 60_000, Math.max(1000, options.maxDurationMs ?? 150 * 60_000));
  const pauseMs = options.pauseMs ?? 0;
  const now = options.now || (() => new Date());
  const started = now().getTime();
  const fetchPage = options.fetchPage || ((url: string) => fetchText(url, { timeoutMs: 30_000, retries: 1, headers: { "user-agent": USER_AGENT } }));
  const byId = new Map<string, SeasonalRentalListing>();
  const advertised: Record<string, number> = {};
  let pagesRead = 0, pagesRequested = 0, failedPages = 0, capped = false;
  interface Stream { department: string; type: TypeSlug; page: number; lastPage: number; seen: Set<string>; repeats: number; barren: number; failures: number; done: boolean }
  const streams: Stream[] = (options.departments || SEASONAL_DEPARTMENTS).flatMap(department =>
    (Object.keys(TYPES) as TypeSlug[]).map(type => ({ department, type, page: 1, lastPage: 1, seen: new Set<string>(),
      repeats: 0, barren: 0, failures: 0, done: false })));
  // Round robin, newest first in every list: a capped run covers houses and apartments of every
  // department to the same recency instead of exhausting Maldonado's apartments first.
  const readNext = async (stream: Stream): Promise<void> => {
    const page = stream.page++;
    pagesRequested++;
    if (pagesRequested > 1 && pauseMs > 0) await sleep(pauseMs);
    let html: string | null = null;
    try { html = await fetchPage(seasonalPageUrl(stream.type, stream.department, page)); } catch { /* counted below */ }
    const parsed = html ? readSeasonalPage(html) : null;
    if (!parsed || parsed.currentPage !== page) {
      failedPages++;
      if (++stream.failures >= 3) stream.done = true;
      return;
    }
    stream.failures = 0;
    pagesRead++;
    if (page === 1) advertised[`${stream.department}/${stream.type}`] = parsed.total;
    stream.lastPage = Math.max(stream.lastPage, parsed.lastPage);
    const readAt = now().toISOString();
    let fresh = 0, priced = 0;
    for (const row of parsed.rows) {
      const id = String(row?.id ?? "");
      if (id && !stream.seen.has(id)) { stream.seen.add(id); fresh++; }
      const listing = row && typeof row === "object" ? toSeasonalListing(row, readAt, now()) : null;
      // The department filter of the URL must hold for the row, or the page is not what we asked.
      if (listing && listing.department === stream.department) { byId.set(listing.id, listing); priced++; }
    }
    stream.repeats = page > 1 && fresh === 0 ? stream.repeats + 1 : 0;
    stream.barren = priced === 0 ? stream.barren + 1 : 0;
    options.onProgress?.(pagesRead, byId.size);
    if (stream.repeats >= 3 || stream.barren >= 4 || !parsed.hasMorePages || stream.page > stream.lastPage) stream.done = true;
  };
  while (streams.some(stream => !stream.done)) {
    for (const stream of streams) {
      if (stream.done) continue;
      if (pagesRequested >= maxPages || now().getTime() - started >= maxDurationMs) { capped = true; break; }
      await readNext(stream);
    }
    if (capped) break;
  }
  const listings = [...byId.values()];
  return { ok: listings.length > 0, readAt: now().toISOString(), listings,
    coverage: { pagesRead, pagesRequested, failedPages, capped, advertised } };
}
