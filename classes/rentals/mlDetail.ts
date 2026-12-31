// Gastos comunes de los avisos de Mercado Libre del directorio de alquileres.
//
// La tarjeta de búsqueda de ML no los trae (sources/mercadolibre.ts), así que los 29.821 avisos de
// ML vigentes el 2026-10-08 —la mitad del directorio— no tenían total mensual: "Menor total
// mensual", el tope del total y el de gastos comunes los dejaban afuera a todos. La ficha propia sí
// los publica, en su tabla de especificaciones ("Gastos comunes | 19.500 UYU"). Muestra de 20
// fichas el 2026-10-08: 16 con la fila, 5 de ellas en "0 UYU". Un cero es lo que el formulario de
// ML guarda cuando nadie escribe nada, así que NO se toma como "sin gastos comunes": la misma regla
// que ventas, donde un cero sólo vale con texto propio expreso.
//
// Lo escribe `sync_rentals_ml_detail.ts` (pm2 `currency-rentals-ml-detail`) y lo reaplica la
// cosecha (`harvestMercadoLibre`) cada vez que vuelve a ver el aviso, porque la tarjeta sigue
// llegando sin el dato y lo pisaría. Sólo completa un campo VACÍO del mismo aviso.
//
// La misma lectura trae el PIN del mapa de la ficha (`map_info.location`), y es lo único que pone a
// los avisos de ML en el mapa: el 2026-10-08 eran 28.899 propiedades vigentes con 0 % de coordenadas
// (InfoCasas 50 %, El País 100 %), así que "cerca de", la distancia y las zonas por punto no las
// veían. Antes de usarlo se midió, porque el pin de Marketplace resultó ser una grilla de ~1 km y
// no el inmueble: contra 38 direcciones con número geocodificadas por Google (ROOFTOP o
// interpolada), mediana 0 m, p75 27 m, p90 161 m — los lejanos son números redondeados por el
// vendedor ("Andes 1200"); y 40 avisos SIN dirección dieron 39 pines distintos, o sea que no cae al
// centroide del barrio. El "APPROXIMATE" de la página es el centroide del PAÍS (`geo_information`),
// no el del aviso. Se publica en la propiedad sólo si su coordenada está vacía, después de la
// deduplicación (`applyDetailPins`, detailPins.ts), para no cambiar qué aviso es el canónico.
//
// Y las FOTOS (2026-10-09): los avisos de ML tenían sólo la portada de la tarjeta. La ficha que ML le
// sirve a nuestra UA declarada es la versión estática para bots (`"isBot":true,"staticMarkup":true`)
// con un mosaico de CINCO fotos ("Imagen 1 de 11" … "Imagen 5 de 11"; en 3 fichas medidas: 5 de 11,
// 5 de 13 y 5 de 29). La lista entera sólo está en el estado que se hidrata en un navegador, en la
// versión móvil —que no trae la tabla de especificaciones, o sea ni gastos comunes ni dormitorios— y
// en la API de ítems, que contesta 403 sin OAuth. Pedir también la móvil duplicaría los pedidos, así
// que se guardan las que lista la misma lectura, a tamaño completo; la portada y la escritura en el
// aviso, en `detailImages.ts`.
//
// Y el TEXTO (2026-11-08): la misma página trae la descripción del aviso
// (`.ui-pdp-description__content`), cuándo se publicó ("Apartamento en Alquiler | Publicado hace 30
// días") y la tienda oficial que lo publica ("Tienda oficial Remax Único"), y no se guardaba nada de
// eso: el 40 % de las fichas no tenía descripción, y como la fecha del aviso era null el orden "Más
// recientes" (freshAt = el día que lo vimos primero) subía a la portada avisos de ML de hace un mes.
// Sin pedidos de más: es la misma página. La fecha y la tienda se publican siempre; la descripción
// sólo con `RENTALS_ML_DETAIL_TEXT=1`, porque hace pasar la guarda de calidad a más fichas.
import * as cheerio from "cheerio";
import { appConnection } from "../appdb";
import { applyGallery, writeOfferGallery } from "./detailImages";
import { inUruguay, type RentalPin } from "./detailPins";
import { rentalDescription, rentalImages, rentalOfferDetails } from "./details";
import { guaranteesFromText, mergeGuarantees } from "./guarantees";
import { parseCurrency, parseMoney } from "./normalize";
import type { RawRental, RentalCurrency } from "./types";

export const ML_DETAIL_COLLECTION = "rentalmldetails";
/** Common expenses move with the building's budget, not every week: one read a month is enough. */
export const ML_DETAIL_REFRESH_DAYS = 30;
/** What an advert keeps in `sellerName` when neither its search card nor its page names a store. */
export const ML_SELLER_PLACEHOLDER = "Mercado Libre";
/** The published excerpt's length (`rentalOfferDetails`): nothing longer is ever shown. */
const ML_DESCRIPTION_LIMIT = 2_400;

/** `RENTALS_ML_DETAIL_TEXT=1` publishes the page's description on the advert. Read per call: off by default. */
export function mlDetailTextEnabled(): boolean {
  return process.env.RENTALS_ML_DETAIL_TEXT === "1";
}

export interface MlRentalDetail {
  listingId: string;
  readAt: string;
  /** What the spec table stated; null = not stated (absent, zero or unreadable as a number). */
  amount: number | null;
  currency: RentalCurrency | null;
  /**
   * The item page's map pin; null = the page has none usable. Absent on rows read before the pin
   * was kept (2026-10-08): those are read again once (see `mlDetailTargets`).
   */
  latitude?: number | null;
  longitude?: number | null;
  /**
   * The spec table's "Dormitorios"; null = not stated. The card's attribute strip leaves it out for
   * some adverts: on 2026-10-08, 531 ML homes had no bedrooms without being a monoambiente, and 10 of
   * 12 sampled pages stated them. Absent on rows read before it was kept.
   */
  bedrooms?: number | null;
  /**
   * The photos the page lists, full size and in its order; empty = none usable. Absent on rows read
   * before photos were kept (2026-10-09): those are read again once (see `mlDetailTargets`).
   */
  images?: string[];
  /**
   * The page's own description, sanitized like every portal's (no contacts, links or markup); null =
   * the page has none. Kept whatever `RENTALS_ML_DETAIL_TEXT` says: the flag decides publishing.
   * The three text fields are written together; rows read before 2026-11-08 have none of them and
   * are read again once (see `mlDetailIsCurrent`).
   */
  description?: string | null;
  /** The day "Publicado hace N días" points to (YYYY-MM-DD); null = not stated in days. */
  publishedAt?: string | null;
  /** "Tienda oficial <nombre>"; null = not an official store (a seller's nickname is never kept). */
  officialStore?: string | null;
  /** Always true for a stored row: failed reads are not stored, so the advert is read again. */
  ok: boolean;
}

const STRING = '"((?:[^"\\\\]|\\\\.)*)"';

/** The value of one row of the item's spec table, as rendered or in the page's JSON; null if absent. */
function specRow(html: string, label: string): string | null {
  const table = new RegExp(
    `<div class="andes-table__header__container">${label}</div></th><td[^>]*>\\s*<span[^>]*class="andes-table__column--value"[^>]*>([^<]*)</span>`
  ).exec(html);
  if (table) return table[1]!;
  const json = new RegExp(`\\{"id":"${label}","text":${STRING}\\}`).exec(html);
  return json ? String(JSON.parse(`"${json[1]}"`)) : null;
}

/** The spec table's "Dormitorios", 0 to 10; anything else is not a count of bedrooms. */
export function parseMlRentalBedrooms(html: string): number | null {
  const raw = specRow(html, "Dormitorios");
  if (raw === null || !/^\s*\d{1,2}\s*$/.test(raw)) return null;
  const value = Number(raw);
  return value <= 10 ? value : null;
}

/** The spec table, rendered or as the page's JSON rows; a page without it states nothing either way. */
const SPEC_TABLE = /andes-table__header__container|ui-vpp-striped-specs|\{"id":"(?:Dormitorios|Ambientes|Superficie total)","text":/;

/**
 * The "Gastos comunes" row of the item's spec table. `undefined` = not an item page we can read
 * (an error page, a challenge): nothing is concluded. `null` = an item page that states nothing usable.
 */
export function parseMlRentalExpenses(html: string): { amount: number; currency: RentalCurrency } | null | undefined {
  const raw = specRow(html, "Gastos comunes");
  // Only a page that carries the spec table can say an advert states nothing. Since 2026-12-08 ML
  // sometimes serves our UA the item page without "Características del inmueble" (same advert,
  // 448 KB without the table, 468 KB and 25 rows a minute later): read as "no gastos comunes", 66 of
  // 66 rereads of one run lost the value and the guard refused the run (CAMBIO-URUGUAY-BACKEND-1Q).
  if (raw === null) return SPEC_TABLE.test(html) ? null : undefined;
  const amount = parseMoney(String(raw));
  const currency = parseCurrency(String(raw));
  return amount && amount > 0 && currency ? { amount, currency } : null;
}

/**
 * The pin of the item page's own map. The page served to our (honest) UA has no interactive map,
 * only its static image, `<img data-testid="static-map" src="…staticmap?…&center=-34.88…%2C-56.17…">`;
 * a browser also gets `"map_info":{…,"location":{"latitude":"-34.88…",…}}`, with the same point
 * (both read on MLU-701446219, 2026-10-08). Never the page's `geo_information`, which is the
 * centroid of Uruguay on every page.
 */
export function parseMlRentalPin(html: string): RentalPin | null {
  const match =
    /data-testid="static-map"[^>]*?\ssrc="[^"]*?[?&;]center=(-?\d{1,2}\.\d+)(?:%2C|,)(-?\d{1,2}\.\d+)/.exec(html) ??
    /"map_info":\{.{0,200}?"location":\{"latitude":"?(-?\d{1,2}\.\d+)"?,"longitude":"?(-?\d{1,2}\.\d+)"?\}/s.exec(html);
  if (!match) return null;
  const latitude = Number(match[1]);
  const longitude = Number(match[2]);
  if (!inUruguay(latitude, longitude)) return null;
  // The country centroid, should a page ever put it on the map too.
  if (Math.abs(latitude + 32.522778) < 1e-4 && Math.abs(longitude + 55.765835) < 1e-4) return null;
  return { latitude, longitude };
}

// Since ~2026-11-12 ML appends the advert's slug to every photo it serves our UA
// (`…_102026-F-alquiler-invernal-de-2-dormitorios.webp`, same bytes as `…-F.webp`). The anchored
// pattern without it read ZERO photos, and the reread guard then refused every run for ten days
// (Sentry CAMBIO-URUGUAY-BACKEND-1Q, the first "exited with code 1" the job ever reported).
const PICTURE = /^https:\/\/http2\.mlstatic\.com\/D_N?Q_NP_(?:2X_)?(\d{3,9}-ML[A-Z]\d{6,15}_\d{4,8})-[A-Z]{1,2}(?:-null|-[a-z\d]+(?:-[a-z\d]+)*)?\.(?:webp|jpe?g|png)$/i;

/** The picture id behind any size of a photo: the card's `…_2X_<id>-C.webp` and the page's `…<id>-F.webp`. */
export function mlPictureId(url: string): string | null {
  return PICTURE.exec(url.trim())?.[1] ?? null;
}

/** One photo, one key, whatever size the URL asks for. */
export const mlPhotoKey = (url: string): string => mlPictureId(url) ?? url;

/** The full-size photo: 1200 px, the same bytes as the `-F-null.webp` the mosaic shows (`-O` is 500 px). */
export const mlPictureUrl = (id: string): string => `https://http2.mlstatic.com/D_NQ_NP_${id}-F.webp`;

/**
 * The advert's own photos, in the page's order and full size; null = the page lists none usable.
 *
 * Each gallery item is labelled "Imagen k de N": the mosaic of the page served to our UA (a
 * `<figure aria-label>` around `<img src="…-F-null.webp">`, five of N) and the carousel of the
 * mobile layout (`<a href="…-O.jpg" aria-label>`, all N). Anything not on ML's image host, or not
 * labelled as a photo of this gallery (the video slide, a banner, the seller's logo), is not taken.
 */
export function parseMlRentalImages(html: string): string[] | null {
  const $ = cheerio.load(html);
  const byPosition = new Map<number, string>();
  $("[aria-label]").each((_, node) => {
    const label = /^Imagen (\d{1,3}) de \d{1,3}\b/.exec($(node).attr("aria-label") ?? "");
    if (!label) return;
    const item = $(node);
    const urls = [item.attr("href"), item.attr("src"), ...item.find("img").toArray().map(img => $(img).attr("src"))];
    const id = urls.map(url => (url ? mlPictureId(url) : null)).find((value): value is string => !!value);
    const position = Number(label[1]);
    if (id && !byPosition.has(position)) byPosition.set(position, id);
  });
  const ids = [...byPosition.entries()].sort((a, b) => a[0] - b[0]).map(([, id]) => id);
  const images = rentalImages([...new Set(ids)].map(mlPictureUrl));
  return images.length ? images : null;
}

/** How many photos the page says the advert has ("Imagen 1 de 21"); 0 = it does not say. */
export function mlPhotoCount(html: string): number {
  return Number(/aria-label="Imagen \d{1,3} de (\d{1,3})\b/.exec(html)?.[1] ?? 0);
}

/**
 * Every photo of the advert, from the gallery the page opens on "21 Fotos" (`readMlGallery`), the
 * page's own five first so the order a visitor sees is kept. Taken only when it lists as many photos
 * as its own tab says and holds the ones of the page: anything else is another layout, and the page's
 * five stay.
 */
export function parseMlRentalGallery(html: string, listed: readonly string[]): string[] | null {
  const tab = /"text":"Fotos \((\d{1,3})\)","id":"pictures"([\s\S]*?)(?:"id":"media_player"|<\/script>)/.exec(html);
  if (!tab) return null;
  const ids = [...new Set([...tab[2]!.matchAll(/"id":"(\d{3,9}-ML[A-Z]\d{6,15}_\d{4,8})"/g)].map(match => match[1]!))];
  const first = listed.map(mlPhotoKey);
  if (ids.length !== Number(tab[1]) || first.some(id => !ids.includes(id))) return null;
  const images = rentalImages([...new Set([...first, ...ids])].map(mlPictureUrl));
  return images.length ? images : null;
}

/**
 * The photos a read leaves stored. A reread that could not open the gallery comes back with the
 * page's five, and saving them over the whole gallery of a month ago would take photos off the
 * advert. So the stored ones stay while the page says it has more than were read, or does not say
 * how many it has (`listed` 0).
 */
export function mlPhotosToKeep(read: readonly string[], listed: number, stored: readonly string[] = []): readonly string[] {
  return stored.length > read.length && (listed === 0 || listed > read.length) ? stored : read;
}

const squash = (text: string): string => text.replace(/\s+/g, " ").trim();

/**
 * The advert's own description, the "Descripción" block of the page, through the same sanitizer as
 * every portal's (phones, emails, links and markup removed, PROPERTY_ADVERTISERS.md) and bounded to
 * what is ever published. null = the page has no description block, or nothing survives the
 * sanitizer: the reader abstains rather than storing an empty string as if it had read one.
 */
export function parseMlRentalDescription(html: string): string | null {
  const $ = cheerio.load(html);
  const node = $(".ui-pdp-description__content").first();
  if (!node.length) return null;
  return rentalDescription(node.html() ?? "", ML_DESCRIPTION_LIMIT) || null;
}

const AGO_UNIT_MS: Record<string, number> = { minuto: 60_000, hora: 3_600_000, dia: 86_400_000 };

/**
 * The day the page says the advert was published, from the header's "Publicado hace 30 días": the
 * read minus that many days (minutes and hours too, which are as exact). Weeks, months and years are
 * rounded figures and never become a date, and neither does anything outside the header. A relisted
 * advert says the age of the relisting.
 */
export function parseMlRentalPublishedAgo(html: string, readAt: string): string | null {
  const read = Date.parse(readAt);
  if (!Number.isFinite(read)) return null;
  const $ = cheerio.load(html);
  const labels = $(".ui-pdp-header__subtitle, .ui-pdp-subtitle").toArray()
    .flatMap(node => [$(node).attr("aria-label") ?? "", $(node).text()]);
  for (const label of labels) {
    const match = /\bPublicado hace (\d{1,3}) (minutos?|horas?|d[ií]as?)\b/i.exec(squash(label));
    if (!match) continue;
    const unit = match[2]!.toLowerCase().replace("í", "i").replace(/s$/, "");
    const ms = Number(match[1]) * (AGO_UNIT_MS[unit] ?? NaN);
    if (!Number.isFinite(ms) || ms < 0 || ms > 400 * 86_400_000) return null;
    return new Date(read - ms).toISOString().slice(0, 10);
  }
  return null;
}

/** Reads of the last three days below which the reader counts as blocked, while a run's worth waits. */
export const ML_DETAIL_STALL = Object.freeze({ days: 3, reads: 50, pending: 100 });

/**
 * Whether ML stopped serving us item pages. Since 2026-12-09 it answers the homes' ones with
 * a CAPTCHA (status 200): 5 pages were read in three weeks while every hourly run ended well, so nobody
 * knew. One failed hour is normal and says nothing.
 */
export const mlDetailStalled = (pending: number, recentReads: number): boolean =>
  pending >= ML_DETAIL_STALL.pending && recentReads < ML_DETAIL_STALL.reads;

/** A store name as published: plain text, one line, bounded; "" when nothing name-like is left. */
const storeName = (value: string): string => {
  const name = squash(rentalDescription(value, 160));
  return name.length >= 2 && name.length <= 80 && /\p{L}/u.test(name) ? name : "";
};

/**
 * The store as ML's own page writes it, whatever the search card's capitals: "REMAX FOCUS" is
 * "Remax Focus" and "CasaGrande" is "Casagrande". One advertiser, one spelling: the names already
 * stored came from the page.
 */
export const mlStoreName = (value: string): string =>
  storeName(value).replace(/\S+/g, word => word.charAt(0).toLocaleUpperCase("es") + word.slice(1).toLocaleLowerCase("es"));

/**
 * The official store ML itself names on the page: "Tienda oficial <a>Remax Único</a>" in the seller
 * box and "Ir a la tienda oficial de <a>Remax Único</a>" under the profile. A private seller's
 * nickname is not a store and is never taken, and the name proves no agency: it becomes the
 * advert's `sellerName` and nothing else. Two different names abstain.
 */
export function parseMlOfficialStore(html: string): string | null {
  const $ = cheerio.load(html);
  const names = new Set<string>();
  $("span").each((_, node) => {
    const label = $(node);
    if (!/^(?:tienda oficial|ir a la tienda oficial de)$/i.test(squash(label.text()))) return;
    const link = label.nextAll("a").first().length ? label.nextAll("a").first() : label.parent().nextAll("a").first();
    const name = storeName(link.text());
    if (name) names.add(name);
  });
  return names.size === 1 ? [...names][0]! : null;
}

/**
 * Whether a stated amount may complete the advert: positive, at least $ 200 a month and not above
 * the rent itself. A typo with a zero too many, or the yearly figure, is larger than the rent; a
 * dollar amount needs the rate to be compared at all.
 */
export function mlDetailExpenses(
  stated: { amount: number; currency: RentalCurrency },
  offer: { price: number; currency: RentalCurrency },
  usdUyu: number
): { commonExpenses: number; commonExpensesCurrency: RentalCurrency } | null {
  const toUyu = (amount: number, currency: RentalCurrency) => (currency === "USD" ? (usdUyu > 0 ? amount * usdUyu : NaN) : amount);
  const expensesUyu = toUyu(stated.amount, stated.currency);
  const rentUyu = toUyu(offer.price, offer.currency);
  if (!(expensesUyu >= 200) || !(rentUyu > 0) || expensesUyu > rentUyu) return null;
  return { commonExpenses: stated.amount, commonExpensesCurrency: stated.currency };
}

export interface MlDetailTarget {
  key: string;
  listingId: string;
  url: string;
  department: string;
  propertyType: string;
  lastSeen: string;
  /** Its page was read before (a month ago, or before a field was kept): after those never read. */
  reread?: boolean;
  /** On a reread, what the stored read stated: `mlRereadRefusal` compares the new read against it. */
  stated?: MlDetailStated;
  /** On a reread, the photos already stored: `mlPhotosToKeep` never trades them for fewer. */
  storedImages?: string[];
}

/** What a read stated, per field a later read of the same page could blank. */
export interface MlDetailStated { expenses: boolean; pin: boolean; photos: boolean; bedrooms: boolean }

export function mlDetailStated(row: Partial<Pick<MlRentalDetail, "amount" | "latitude" | "images" | "bedrooms">>): MlDetailStated {
  return {
    expenses: typeof row.amount === "number" && row.amount > 0,
    pin: typeof row.latitude === "number",
    photos: Array.isArray(row.images) && row.images.length > 0,
    bedrooms: typeof row.bedrooms === "number",
  };
}

/**
 * When a run's rereads stop saving. An advert can drop its gastos comunes row or its map, but when
 * half of a run's rereads lose the same field the page ML serves changed, not the adverts. Saved,
 * that run would replace good rows with empty ones (`saveMlDetails` sets the whole row), and the
 * harvest would stop putting the fields back on the adverts: over the ~28.000 rereads that the text
 * fields of 2026-11-08 started, in five days. Twenty rereads that had the field, at least, so a run
 * of a few never decides.
 */
export const ML_REREAD_GUARD = { minimum: 20, share: 0.5 } as const;
const STATED_FIELDS: Record<keyof MlDetailStated, string> = { expenses: "gastos comunes", pin: "pin", photos: "fotos", bedrooms: "dormitorios" };

/** Why this run's reads must not be saved, or null. Only rereads count: a first read has nothing to lose. */
export function mlRereadRefusal(reads: ReadonlyArray<{ before?: MlDetailStated; after: MlRentalDetail }>): string | null {
  for (const field of Object.keys(STATED_FIELDS) as Array<keyof MlDetailStated>) {
    const had = reads.filter(read => read.before?.[field]);
    const lost = had.filter(read => !mlDetailStated(read.after)[field]).length;
    if (had.length >= ML_REREAD_GUARD.minimum && lost >= had.length * ML_REREAD_GUARD.share) {
      return `${lost} de ${had.length} relecturas perdieron ${STATED_FIELDS[field]}`;
    }
  }
  return null;
}

const HOMES = new Set(["apartamento", "casa"]);

/**
 * Adverts never read first: a re-read only refreshes, a first read is the advert's only total, pin
 * and photos. Then Montevideo homes (where the total decides most searches), then homes, freshest first.
 */
export function prioritizeMlDetailTargets(rows: readonly MlDetailTarget[], budget: number): MlDetailTarget[] {
  const score = (row: MlDetailTarget) => (HOMES.has(row.propertyType) ? 2 : 0) + (row.department === "Montevideo" ? 1 : 0);
  return [...rows]
    .sort((a, b) =>
      Number(a.reread === true) - Number(b.reread === true) ||
      score(b) - score(a) || b.lastSeen.localeCompare(a.lastSeen) || a.listingId.localeCompare(b.listingId))
    .slice(0, Math.max(0, budget));
}

/**
 * A stored read that needs no other: successful, under a month old and with every field this job
 * keeps. A row without the pin (kept since 2026-10-08), the photos (since 2026-10-09) or the text
 * (description, publication day and official store, since 2026-11-08) predates them and is read
 * once more: ~28.000 rows, about five days at 240 an hour, and never before an advert read for the
 * first time. The three text fields are always written together, so `publishedAt` (null or a day)
 * marks them all and `mlDetailTargets` never has to load the descriptions to know.
 */
export function mlDetailIsCurrent(row: Record<string, unknown>, freshFrom: string): boolean {
  return row.ok === true && String(row.readAt ?? "") >= freshFrom && row.latitude !== undefined && row.images !== undefined &&
    row.publishedAt !== undefined;
}

const details = () => appConnection().collection(ML_DETAIL_COLLECTION);
const listings = () => appConnection().collection("rentallistings");

/** Live Mercado Libre adverts whose item page was never read, read before a field was kept, or a month ago. */
export async function mlDetailTargets(now: Date, budget: number, days = 10): Promise<MlDetailTarget[]> {
  const cutoff = new Date(now.getTime() - days * 86_400_000).toISOString().slice(0, 10);
  const rows = await listings()
    .find(
      { offers: { $elemMatch: { source: "mercadolibre", lastSeen: { $gte: cutoff } } } },
      { projection: { key: 1, department: 1, propertyType: 1, "offers.source": 1, "offers.listingId": 1, "offers.url": 1, "offers.lastSeen": 1 } }
    )
    .toArray();
  const targets: MlDetailTarget[] = [];
  for (const row of rows) {
    for (const offer of Array.isArray(row.offers) ? row.offers : []) {
      if (offer?.source !== "mercadolibre" || typeof offer.listingId !== "string" || String(offer.lastSeen || "") < cutoff) continue;
      if (!/^https:\/\/[a-z]+\.mercadolibre\.com\.uy\/MLU-\d+/.test(String(offer.url || ""))) continue;
      targets.push({
        key: String(row.key),
        listingId: offer.listingId,
        url: String(offer.url),
        department: String(row.department || ""),
        propertyType: String(row.propertyType || ""),
        lastSeen: String(offer.lastSeen || ""),
      });
    }
  }
  const fresh = new Date(now.getTime() - ML_DETAIL_REFRESH_DAYS * 86_400_000).toISOString();
  const current = new Set<string>();
  const readBefore = new Map<string, Required<Pick<MlDetailTarget, "stated" | "storedImages">>>();
  for (let i = 0; i < targets.length; i += 5_000) {
    const ids = targets.slice(i, i + 5_000).map(target => target.listingId);
    const docs = await details()
      .find(
        { listingId: { $in: ids } },
        { projection: { listingId: 1, ok: 1, readAt: 1, amount: 1, latitude: 1, bedrooms: 1, images: 1, publishedAt: 1 } }
      )
      .toArray();
    for (const doc of docs) {
      if (mlDetailIsCurrent(doc, fresh)) current.add(String(doc.listingId));
      else readBefore.set(String(doc.listingId), { stated: mlDetailStated(doc as Partial<MlRentalDetail>), storedImages: Array.isArray(doc.images) ? doc.images : [] });
    }
  }
  const pending = targets
    .filter(target => !current.has(target.listingId))
    .map(target => (readBefore.has(target.listingId) ? { ...target, reread: true, ...readBefore.get(target.listingId) } : target));
  return prioritizeMlDetailTargets(pending, budget);
}

export async function saveMlDetails(rows: readonly MlRentalDetail[]): Promise<void> {
  if (!rows.length) return;
  await details().createIndex({ listingId: 1 }, { unique: true });
  await details().bulkWrite(
    rows.map(row => ({ updateOne: { filter: { listingId: row.listingId }, update: { $set: row }, upsert: true } })),
    { ordered: false }
  );
}

/**
 * Completes the stored offer — only its empty `commonExpenses` — with what its own page stated.
 * Nothing else on the property moves: no date is renewed and no other advert is touched.
 */
export async function writeMlDetailExpenses(
  target: Pick<MlDetailTarget, "key" | "listingId">,
  expenses: { commonExpenses: number; commonExpensesCurrency: RentalCurrency }
): Promise<boolean> {
  const result = await listings().updateOne(
    { key: target.key },
    { $set: { "offers.$[o].commonExpenses": expenses.commonExpenses, "offers.$[o].commonExpensesCurrency": expenses.commonExpensesCurrency } },
    { arrayFilters: [{ "o.listingId": target.listingId, "o.commonExpenses": null }] }
  );
  return result.modifiedCount > 0;
}

/** How many adverts a harvest completed from their stored pages, per field. */
export interface MlDetailFilled {
  expenses: number;
  bedrooms: number;
  images: number;
  publishedAt: number;
  sellers: number;
  descriptions: number;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Who publishes an advert ML shows under an official store. The badge is ML's own word that a
 * business publishes it (a private seller has no store), so it contradicts a "dueño directo" read
 * from the title, and a contradiction cancels the claim (PROPERTY_ADVERTISERS.md, the rule
 * `advertiserClassification` applies to a portal's agency field): no owner-direct declaration, and
 * a "particular" that only that claim made becomes "desconocido". The name still proves no agency,
 * so nothing is promoted to "inmobiliaria" either. `null` and not absent: retention
 * (advertiserRetention.ts) brings back an earlier read's claim when the field is `undefined`.
 */
export function officialStoreSeller(row: Pick<RawRental, "sellerType">): Pick<RawRental, "sellerType" | "ownerDirect"> {
  return { sellerType: row.sellerType === "particular" ? "desconocido" : row.sellerType, ownerDirect: null };
}

/**
 * Puts what the stored item pages stated back on the raw adverts, only in EMPTY fields: the card
 * arrives again every hour with no common expenses, bedrooms, photos, publication day, store or
 * description. The publication day and the official store always; the description only with
 * `text` (`RENTALS_ML_DETAIL_TEXT=1`), and with it the guarantees it names, the way every portal's
 * description adds them. Furniture, periods and (RENTALS_GC_FROM_TEXT) gastos comunes are read from
 * it afterwards, with every portal's (`applyRentalTextFacts`, sources/index.ts). Pure.
 */
export function applyMlDetailRows(
  rows: RawRental[],
  stated: ReadonlyMap<string, MlRentalDetail>,
  usdUyu: number,
  options: { text?: boolean } = {}
): MlDetailFilled {
  const filled: MlDetailFilled = { expenses: 0, bedrooms: 0, images: 0, publishedAt: 0, sellers: 0, descriptions: 0 };
  for (const row of rows) {
    if (row.source !== "mercadolibre") continue;
    const detail = stated.get(row.listingId);
    if (!detail) continue;
    if (row.commonExpenses === null && detail.amount && detail.currency) {
      const expenses = mlDetailExpenses({ amount: detail.amount, currency: detail.currency }, row, usdUyu);
      if (expenses) {
        row.commonExpenses = expenses.commonExpenses;
        row.commonExpensesCurrency = expenses.commonExpensesCurrency;
        filled.expenses++;
      }
    }
    // Only a home: a "Dormitorios" row on an office or a shop is the form's leftover, not a unit.
    if (row.bedrooms === null && typeof detail.bedrooms === "number" && (row.propertyType === "apartamento" || row.propertyType === "casa")) {
      row.bedrooms = detail.bedrooms;
      filled.bedrooms++;
    }
    // The card's cover stays the advert's `image`; the gallery holds the page's other photos.
    if (applyGallery(row, detail.images, mlPhotoKey)) filled.images++;
    // "Más recientes" sorts by the newest publication day of a property's adverts, else by the day
    // we first saw it: without this, an advert ML published a month ago headed the list today.
    if (!row.publishedAt && typeof detail.publishedAt === "string" && DAY.test(detail.publishedAt)) {
      row.publishedAt = detail.publishedAt;
      filled.publishedAt++;
    }
    // Only over the card's placeholder: "Particular" (the private-seller pass) is a finding, not a gap.
    if (row.sellerName === ML_SELLER_PLACEHOLDER && typeof detail.officialStore === "string" && detail.officialStore) {
      row.sellerName = detail.officialStore;
      Object.assign(row, officialStoreSeller(row));
      filled.sellers++;
    }
    if (options.text && !row.details?.description && typeof detail.description === "string" && detail.description) {
      row.details = row.details ? { ...row.details, description: detail.description } : rentalOfferDetails({ description: detail.description });
      row.guarantees = mergeGuarantees([row.guarantees, guaranteesFromText(detail.description)]);
      filled.descriptions++;
    }
  }
  return filled;
}

/**
 * The harvest's half: what the item pages already stated, loaded and put back before the property is
 * saved (`applyMlDetailRows`). The descriptions are loaded only when they will be published.
 */
export async function applyMlDetails(rows: RawRental[], usdUyu: number): Promise<MlDetailFilled> {
  const text = mlDetailTextEnabled();
  const own = rows.filter(row => row.source === "mercadolibre");
  const stated = new Map<string, MlRentalDetail>();
  for (let i = 0; i < own.length; i += 5_000) {
    const ids = own.slice(i, i + 5_000).map(row => row.listingId);
    const docs = await details()
      .find(
        {
          listingId: { $in: ids },
          $or: [
            { amount: { $gt: 0 } }, { bedrooms: { $type: "number" } }, { "images.0": { $exists: true } },
            { publishedAt: { $type: "string" } }, { officialStore: { $type: "string" } },
            ...(text ? [{ description: { $type: "string" } }] : []),
          ],
        },
        { projection: text ? { _id: 0 } : { _id: 0, description: 0 } }
      )
      .toArray();
    for (const doc of docs) stated.set(String(doc.listingId), doc as unknown as MlRentalDetail);
  }
  return applyMlDetailRows(own, stated, usdUyu, { text });
}

/** The property's empty bedrooms, right away; the harvest keeps them (`applyMlDetails`). */
export async function writeMlDetailBedrooms(target: Pick<MlDetailTarget, "key" | "propertyType">, bedrooms: number): Promise<boolean> {
  if (target.propertyType !== "apartamento" && target.propertyType !== "casa") return false;
  const result = await listings().updateOne({ key: target.key, bedrooms: null }, { $set: { bedrooms } });
  return result.modifiedCount > 0;
}

/** The advert's photos, right away, when they are more than it shows; the harvest keeps them. */
export async function writeMlDetailImages(target: Pick<MlDetailTarget, "key" | "listingId">, images: readonly string[]): Promise<boolean> {
  return writeOfferGallery(target, images, mlPhotoKey);
}

/**
 * `freshnessOf` (dedupe.ts) for a property's offers, in aggregation: the newest publication day,
 * else the newest day we first saw an offer, else the stored value. Two-argument `$ifNull`, nested:
 * production runs MongoDB 4.4, and the three-argument form only exists from 5.0.
 */
const FRESHNESS_OF_OFFERS = { $ifNull: [{ $max: "$offers.publishedAt" }, { $ifNull: [{ $max: "$offers.firstSeen" }, "$freshAt"] }] };

/**
 * The advert's publication day, right away, only where it has none; and with it the property's
 * `freshAt` (what "Más recientes" sorts by and "publicado en los últimos N días" filters on, stored),
 * which kept the day we first saw it until the harvest next wrote it. Only on a one-advert property:
 * the 4 of ~89.700 with more are left to the harvest, which weighs the other adverts' days.
 * A failed recompute is only logged: the day is written, the next run's `repairMlFreshAt` fixes the
 * freshAt, and throwing here would lose every page the run read so far (saved after the loop).
 */
export async function writeMlDetailPublishedAt(target: Pick<MlDetailTarget, "key" | "listingId">, publishedAt: string): Promise<boolean> {
  if (!DAY.test(publishedAt)) return false;
  const result = await listings().updateOne(
    { key: target.key },
    { $set: { "offers.$[o].publishedAt": publishedAt } },
    { arrayFilters: [{ "o.listingId": target.listingId, "o.publishedAt": null }] }
  );
  if (result.modifiedCount <= 0) return false;
  try {
    await listings().updateOne({ key: target.key, "offers.1": { $exists: false } }, [{ $set: { freshAt: FRESHNESS_OF_OFFERS } }]);
  } catch (error) {
    console.warn("[rentals-ml-detail] freshAt no recalculado", target.key, error);
  }
  return true;
}

/** A one-advert property whose advert states a publication day (`YYYY-MM-DD…`). */
const SINGLE_OFFER_WITH_DAY = { "offers.1": { $exists: false }, "offers.0.publishedAt": { $regex: /^\d{4}-\d{2}-\d{2}/ } };
const FIRST_OFFER_DAY = { $arrayElemAt: ["$offers.publishedAt", 0] };

/**
 * The one-advert properties whose stored `freshAt` is not their advert's publication day: written
 * before `writeMlDetailPublishedAt` moved it (1.852 on 2026-11-20, 1.058 of them older than the day),
 * or by any other path that set the day alone. At most `limit` per call, one collection scan; the
 * filter is repeated on the write so a property that gained an advert in between is left alone.
 * Returns how many it repaired, or with `dryRun` how many it would (and writes nothing).
 */
export async function repairMlFreshAt(limit = 1_000, dryRun = false): Promise<number> {
  const rows = await listings()
    .find(
      { ...SINGLE_OFFER_WITH_DAY, $expr: { $ne: ["$freshAt", FIRST_OFFER_DAY] } },
      // A limit of 0 means "no limit" to MongoDB: never the whole collection in one call.
      { projection: { _id: 0, key: 1 }, limit: Math.max(1, Math.floor(limit) || 1), maxTimeMS: 30_000 }
    )
    .toArray();
  const keys = rows.map(row => String(row.key));
  if (dryRun || !keys.length) return keys.length;
  const result = await listings().updateMany(
    { key: { $in: keys }, ...SINGLE_OFFER_WITH_DAY },
    [{ $set: { freshAt: FIRST_OFFER_DAY } }],
    { maxTimeMS: 30_000 }
  );
  return result.modifiedCount;
}

/**
 * `repairMlFreshAt` for the job's run: its failure fails nothing (the detail reads still happen)
 * and comes back as `error`, so it lands in the run's one summary line and not only in a pm2 log
 * that rotates. `repaired` is null when it failed.
 */
export async function runMlFreshAtRepair(limit: number, dryRun: boolean): Promise<{ repaired: number | null; error: string }> {
  try {
    return { repaired: await repairMlFreshAt(limit, dryRun), error: "" };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[rentals-ml-detail] no se pudo reparar freshAt", message);
    return { repaired: null, error: message || "error" };
  }
}

/**
 * The official store as the advert's publisher, right away, only over the card's placeholder, and
 * without the owner-direct claim it contradicts (`officialStoreSeller`), as the harvest writes it.
 */
export async function writeMlDetailSeller(target: Pick<MlDetailTarget, "key" | "listingId">, officialStore: string): Promise<boolean> {
  if (!officialStore) return false;
  const placeholder = { "o.listingId": target.listingId, "o.sellerName": ML_SELLER_PLACEHOLDER };
  // First, while the placeholder still marks the advert: the update below replaces it.
  await listings().updateOne(
    { key: target.key },
    { $set: { "offers.$[o].sellerType": "desconocido" } },
    { arrayFilters: [{ ...placeholder, "o.sellerType": "particular" }] }
  );
  const result = await listings().updateOne(
    { key: target.key },
    { $set: { "offers.$[o].sellerName": officialStore, "offers.$[o].ownerDirect": null } },
    { arrayFilters: [placeholder] }
  );
  return result.modifiedCount > 0;
}

/**
 * The page's description on the stored advert, right away, only while it shows none. Call it only
 * with `RENTALS_ML_DETAIL_TEXT=1`; the harvest adds the guarantees it names when it next reads it.
 */
export async function writeMlDetailDescription(target: Pick<MlDetailTarget, "key" | "listingId">, description: string): Promise<boolean> {
  if (!description) return false;
  const row = await listings().findOne({ key: target.key }, { projection: { "offers.listingId": 1, "offers.details.description": 1 } });
  const offers: Array<{ listingId?: unknown; details?: { description?: unknown } }> = row && Array.isArray(row.offers) ? row.offers : [];
  const offer = offers.find(item => item?.listingId === target.listingId);
  if (!offer || (typeof offer.details?.description === "string" && offer.details.description)) return false;
  const result = offer.details
    ? await listings().updateOne(
        { key: target.key },
        { $set: { "offers.$[o].details.description": rentalDescription(description, ML_DESCRIPTION_LIMIT) } },
        { arrayFilters: [{ "o.listingId": target.listingId, "o.details": { $type: "object" }, "o.details.description": { $in: ["", null] } }] }
      )
    : await listings().updateOne(
        { key: target.key },
        { $set: { "offers.$[o].details": rentalOfferDetails({ description }) } },
        { arrayFilters: [{ "o.listingId": target.listingId, "o.details": { $exists: false } }] }
      );
  return result.modifiedCount > 0;
}
