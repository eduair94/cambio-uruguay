import { infoCasasAdvertiser } from "../../rentals/advertiser";
import { rentalDescription, rentalImages } from "../../rentals/details";
import { fetchText } from "../../rentals/net";
import { canonicalDepartment, DEPARTMENTS, flatten, parseCurrency } from "../../rentals/normalize";
import { readInfoCasasSalePage, type InfoCasasSalePage, type InfoCasasSaleRow } from "../../propertyopportunities/sales";
import type { LandPart, LandPortalFacts, LandReading, LandReadOptions, LandSeaBand } from "../types";

const ORIGIN = "https://www.infocasas.com.uy";
const USER_AGENT = "CambioUruguayBot/1.0 (+https://cambio-uruguay.com; land price index; contact via site)";
export const INFOCASAS_LAND_SECTIONS = ["terrenos", "chacras-o-campos"] as const;
type Section = (typeof INFOCASAS_LAND_SECTIONS)[number];

const infoCasasStream = (section: Section, department: string): string => `${section}/${flatten(department).replace(/\s+/g, "-")}`;
const STREAMS = new Map(INFOCASAS_LAND_SECTIONS.flatMap(section => DEPARTMENTS.map(department => [infoCasasStream(section, department), { section, department }] as const)));
export const INFOCASAS_LAND_STREAMS: readonly string[] = [...STREAMS.keys()];

/** The land form's own fields, on top of the ones a home shares. */
export interface InfoCasasLandRow extends InfoCasasSaleRow {
  finances?: unknown;
  barter?: unknown;
  seaview?: unknown;
  seaDistanceName?: unknown;
  frontLength?: unknown;
  allowedHeight?: unknown;
  pausd?: unknown;
  /** `true`: the portal draws a circle and calls the place approximate; `false`: a pin. */
  pointType?: unknown;
  youtube?: unknown;
}

const number = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "" || typeof value === "boolean") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};
const positive = (value: unknown): number | null => {
  const parsed = number(value);
  return parsed !== null && parsed > 0 ? parsed : null;
};
const on = (value: unknown): boolean => value === true || value === 1 || value === "1";
const within = (value: number | null, min: number, max: number) => value !== null && value >= min && value <= max ? value : null;

const SEA_DISTANCE: Record<string, LandSeaBand> = {
  "frente al mar": "front", "menos de 100 m": "200", "100 m": "200", "200 m": "200", "300 m": "500", "400 m": "500", "500 m": "500", "menos de 1000 m": "1000",
};
function seaDistance(value: unknown): LandSeaBand | null {
  const label = flatten(String(value ?? "")).replace(/(\d)\s+(?=\d{3}\b)/g, "$1").replace(/(\d)m\b/g, "$1 m");
  return SEA_DISTANCE[label] ?? null;
}

/** The portal keeps the address of the player (`https://www.youtube.com/embed/ldS4kkHqvjA`) or of the video. */
function youtubeId(value: unknown): string | null {
  return /(?:youtube(?:-nocookie)?\.com\/(?:embed\/|shorts\/|watch\?(?:[^#]*&)?v=)|youtu\.be\/)([\w-]{11})(?![\w-])/.exec(String(value ?? ""))?.[1] ?? null;
}

/** Names the portal uses when the advertiser picked no place. */
const NO_PLACE = new Set(["zona rural", "rural", "otras", "otros", "otra", "barrios privados", "centro"]);

/** `null` = not a land for sale we can publish; `"withdrawn"` = the portal says it is gone. */
export function readInfoCasasLand(row: InfoCasasLandRow, section: Section, readAt: string): LandReading | "withdrawn" | null {
  const id = String(row.id || "");
  if (!/^\d{1,18}$/.test(id) || String(row.operation_type_id) !== "1") return null;
  if (row.active === false || row.active === 0 || on(row.deleted) || on(row.sold) || on(row.pausd) || on(row.hidePrice) || on(row.price?.hidePrice)) return "withdrawn";
  const type = flatten(String(row.property_type?.name || ""));
  if (type !== "terreno" && type !== "chacra o campo") return null;
  const amount = positive(row.price?.amount), currency = parseCurrency(String(row.price?.currency?.name || ""));
  const title = rentalDescription(row.title, 500).replace(/\s+/g, " ");
  const description = rentalDescription(row.description);
  const department = canonicalDepartment(String(row.locations?.state?.[0]?.name || ""));
  const country = flatten(String(row.locations?.country?.[0]?.name || ""));
  if (!title || amount === null || !currency || !department || (country && country !== "uruguay")) return null;
  let url: URL;
  try {
    url = new URL(String(row.link || ""), ORIGIN);
    if (url.origin !== ORIGIN || url.username || url.password || url.pathname.split("/").filter(Boolean).pop() !== id) return null;
    url.search = ""; url.hash = "";
  } catch { return null; }
  const names = (Array.isArray(row.locations?.neighbourhood) ? row.locations!.neighbourhood! : []).slice(0, 2)
    .map(node => rentalDescription(node?.name, 160)).filter(name => name && !(department === "Montevideo" && flatten(name) === "montevideo"));
  // "Centro" is a place only next to the town it is the centre of, or in Montevideo.
  const named = names.filter(name => !NO_PLACE.has(flatten(name)) || (flatten(name) === "centro" && (names.length > 1 || department === "Montevideo")));
  const latitude = number(row.latitude), longitude = number(row.longitude), shown = row.showAddress === true;
  const built = positive(row.m2Built), videoId = youtubeId(row.youtube);
  const portal: LandPortalFacts = {
    financing: on(row.finances) ? true : null,
    swap: on(row.barter) ? true : null,
    seaView: on(row.seaview) ? true : null,
    sea: seaDistance(row.seaDistanceName),
    frontM: within(number(row.frontLength), 4, 2_000),
    heightM: within(number(row.allowedHeight), 6, 120),
  };
  return {
    id: `infocasas:${id}`, source: "infocasas", stream: infoCasasStream(section, department), url: url.href, title, description,
    rural: type !== "terreno" || section === "chacras-o-campos", amount, currency,
    // `m2` repeats the land, except when something else is built: then it can be the house.
    declared: positive(row.m2Terrain) ?? (built !== null && built !== positive(row.m2) ? null : positive(row.m2)),
    builtM2: built !== null && built >= 15 ? built : null, portal,
    department, place: named[0] || "", area: named[1] || "",
    address: shown ? rentalDescription(row.address, 300) : "",
    // `showAddress` hides the street and nothing else: the portal draws this point for every visitor
    // either way, as a circle when it is a zone (checked on its page and in its code, 2026-12-28).
    geo: latitude !== null && longitude !== null && latitude >= -35.1 && latitude <= -30 && longitude >= -58.5 && longitude <= -53
      ? { lat: latitude, lng: longitude, ...(row.pointType === true || !shown ? { around: true as const } : {}) } : null,
    images: rentalImages([row.img, ...(Array.isArray(row.images) ? row.images.map(item => item?.image) : [])]).slice(0, 30),
    ...(videoId ? { videoId } : {}),
    sellerName: rentalDescription(row.owner?.name, 160).replace(/\s+/g, " "),
    sellerKey: row.owner?.id ? `infocasas:${String(row.owner.id)}` : "",
    advertiser: infoCasasAdvertiser(row.owner, { url: url.href, title, description, observedAt: readAt }),
    publishedAt: typeof row.created_at === "string" && /^\d{4}-\d{2}-\d{2}$/.test(row.created_at) ? row.created_at : null,
    lastSeen: readAt,
  };
}

/** robots.txt forbids `/venta/*-y-*` and allows `/venta/*treinta-y-tres` by name. */
export function infoCasasLandUrl(section: Section, department: string, page: number): string {
  if (!INFOCASAS_LAND_SECTIONS.includes(section) || !DEPARTMENTS.includes(department) || !Number.isInteger(page) || page < 1) throw new Error("invalid land page");
  return `${ORIGIN}/venta/${section}/${flatten(department).replace(/\s+/g, "-")}${page > 1 ? `/pagina${page}` : ""}?order=3`;
}

/** First pages where the new adverts appear: these lists have 96 % of the land adverts (2026-12-26). */
const NEWEST: Readonly<Record<string, number>> = {
  "terrenos/maldonado": 4, "terrenos/montevideo": 2, "terrenos/canelones": 2, "terrenos/rocha": 1, "terrenos/colonia": 1,
  "chacras-o-campos/maldonado": 2, "chacras-o-campos/canelones": 1,
};
/** Pages in a row that nobody answers: it is the portal that is down, not the pages. */
const DOWN = 6;

/**
 * The land adverts of the portal, department by department and newest first. The national list is not
 * used: a name the portal does not know answers with the whole country, so each page has to prove
 * it is the department's. A page is asked twice before it counts as failed.
 *
 * All of them are ~530 pages, and a page takes about 8 seconds from the server (propertyyield/
 * seasonalSource.ts): an hour and a half, so what does not fit in the time is the next run's.
 */
export async function* readInfoCasasLands(options: LandReadOptions): AsyncGenerator<LandPart> {
  const now = options.now || (() => new Date()), started = now().getTime();
  const limit = options.maxDurationMs ?? 120 * 60_000;
  const fetchPage = options.fetchPage || ((url: string) => fetchText(url, { timeoutMs: 40_000, retries: 0, headers: { "user-agent": USER_AGENT } }));
  const plan: Array<[string, number]> = [
    ...(options.newest ? Object.entries(NEWEST).filter(([stream]) => !options.whole.includes(stream)) : []),
    ...options.whole.map((stream): [string, number] => [stream, Infinity]),
  ];
  let inARow = 0;
  for (const [stream, upTo] of plan) {
    const { section, department } = STREAMS.get(stream)!, listings = new Map<string, LandReading>(), withdrawn = new Set<string>(), ids = new Set<string>();
    let total = 0, last = 1, pages = 0, failed = 0, cut = "";
    const read = async (page: number): Promise<InfoCasasSalePage | null> => {
      for (let attempt = 0; attempt < 2; attempt++) {
        pages++;
        const html = await fetchPage(infoCasasLandUrl(section, department, page)).catch(() => null);
        const parsed = html ? readInfoCasasSalePage(html) : null;
        const own = parsed?.rows.every(row => canonicalDepartment(String(row.locations?.state?.[0]?.name || "")) === department);
        if (parsed && own && (parsed.currentPage === page || parsed.total === 0)) return parsed;
      }
      return null;
    };
    for (let page = 1; page <= Math.min(last, upTo); page++) {
      cut = now().getTime() - started >= limit ? "sin tiempo" : inARow >= DOWN ? "el portal dejó de contestar" : "";
      if (cut) break;
      const parsed = await read(page);
      if (!parsed) { failed++; inARow++; continue; }
      inARow = 0;
      total = Math.max(total, parsed.total); last = Math.max(last, parsed.lastPage);
      const readAt = now().toISOString();
      for (const row of parsed.rows) {
        ids.add(String(row.id));
        const listing = readInfoCasasLand(row as InfoCasasLandRow, section, readAt);
        if (listing === "withdrawn") withdrawn.add(`infocasas:${String(row.id)}`);
        else if (listing) listings.set(listing.id, listing);
      }
    }
    withdrawn.forEach(id => listings.delete(id));
    if (pages) yield {
      source: "infocasas", stream, readAt: now().toISOString(), listings: [...listings.values()], withdrawn: [...withdrawn], total, seen: ids.size,
      // The list moves while it is read: adverts enter and leave between the first page and the last.
      whole: upTo === Infinity && !cut && !failed && ids.size >= total * 0.97 - 2, pages, failed, pending: 0,
      note: cut || (failed ? `${failed} páginas sin respuesta` : ""),
    };
    if (cut) return;
  }
}
