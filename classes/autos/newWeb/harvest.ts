// Lee los 0 km de las webs de marcas y concesionarias (./sites.ts). Un sitio caído o rediseñado no
// afecta a los demás: queda con cero ofertas y su motivo, y lo que ya estaba publicado vence solo.
import { robotsAllows } from "../../bankosbrands/site";
import { fold } from "../normalize";
import { pattern, rowsOf, strip, type PatternRow } from "./pattern";
import { NEW_CAR_SITES, type NewCarSite } from "./sites";
import type { NewCarOffer } from "./types";

export interface PageRead {
  body: string | null;
  failure: string | null;
}
export type PageReader = (url: string) => Promise<PageRead>;

export interface NewCarSiteRead {
  site: NewCarSite;
  offers: NewCarOffer[];
  requests: number;
  /** Por qué no trajo nada, o qué parte falló. */
  note: string | null;
}

/** Más fichas que éstas en una marca es una lista mal leída, no un catálogo. */
const MAX_MODEL_PAGES = 45;
/** Sitios a la vez; dentro de cada uno, de a una página. */
const PARALLEL_SITES = 8;
/** Textos de la página que un patrón puede tomar por nombre de un auto o de una versión. */
const NOT_A_NAME = /^(?:desde|precio.*|usd|u\$s|ver(?: .*)?|versiones|0 ?km|conoce.*|descubr.*|explorar.*|cotiz.*|consult.*|contact.*|solicit.*|test ?drive.*|nuevo|modelos?|vehiculos|suvs?|autos|pick ?ups?|sedan|hatchback|inicio|home|volver|mas info.*|descargar.*|agendar.*|ficha.*|imp\.? inc.*|\d+)$/;

const isName = (text: string | null): text is string => !!text && /[a-z]/i.test(text) && !NOT_A_NAME.test(fold(text).trim());

function absolute(href: string | null, page: string): string | null {
  if (!href) return null;
  try {
    const url = new URL(href.trim(), page);
    url.hash = "";
    return /^https?:$/.test(url.protocol) ? url.toString().replace(/^http:/, "https:") : null;
  } catch {
    return null;
  }
}

/** La foto que la propia página elige para presentarse. */
function pagePicture(html: string, page: string): string | null {
  const tag = /<meta\b[^>]*property=["']og:image["'][^>]*>/i.exec(html)?.[0];
  const src = tag && /content=["']([^"']+)["']/i.exec(tag)?.[1];
  return src && !/logo|favicon|placeholder|default/i.test(src) ? absolute(src, page) : null;
}

/** Si no eligió ninguna, la primera cuyo archivo nombra al modelo («outlander-frente.webp»). */
function pictureNaming(name: string | null, text: string, page: string): string | null {
  const tokens = fold(name ?? "").split(/[^a-z0-9]+/).filter(token => token.length > 1);
  const plain = (src: string): string => fold(src).replace(/[^a-z0-9]+/g, "");
  if (!tokens.length) return null;
  const found = [...text.matchAll(/▣([^|]+)/g)].map(match => match[1]!)
    .find(src => !/logo|icon|\.svg/i.test(src) && plain(src.split("/").pop() ?? "").includes(tokens.join("")));
  return absolute(found ?? null, page);
}

interface Model {
  name: string | null;
  url: string;
  card: NewCarOffer | null;
  picture: string | null;
}

const compiled = new Map<string, RegExp>();
function rows(text: string, sources: readonly string[]): PatternRow[] {
  // El primer patrón que encuentra algo gana: los siguientes son la forma vieja o la reducida.
  for (const source of sources) {
    const expression = compiled.get(source) ?? pattern(source);
    compiled.set(source, expression);
    const found = rowsOf(text, expression);
    if (found.length) return found;
  }
  return [];
}

/** El nombre de un modelo cuando la tarjeta es sólo un enlace: «/tera-modelo-0km-58» → «tera». */
const nameFromUrl = (url: string): string =>
  decodeURIComponent(new URL(url).pathname.split("/").filter(Boolean).pop() ?? "").replace(/-modelo-0km.*$|\.html?$/i, "").replace(/[-_]+/g, " ").trim();

export async function readNewCarSite(site: NewCarSite, readPage: PageReader): Promise<NewCarSiteRead> {
  const result: NewCarSiteRead = { site, offers: [], requests: 0, note: null };
  const failures: string[] = [];
  const robots = await readPage(`${site.origin}/robots.txt`);
  // Un 4xx es "no hay robots.txt"; un 5xx o un corte es no saber qué dice, y entonces no se entra.
  if (robots.body === null && !/^HTTP 4/.test(robots.failure ?? "")) return { ...result, note: `robots.txt: ${robots.failure}` };
  const read = async (url: string): Promise<string | null> => {
    const { pathname, search } = new URL(url);
    if (robots.body && !robotsAllows(robots.body, `${pathname}${search}`)) {
      failures.push(`${pathname}: excluida por robots.txt`);
      return null;
    }
    result.requests += 1;
    const page = await readPage(url);
    if (page.body === null) failures.push(`${pathname}: ${page.failure}`);
    return page.body;
  };

  const models = new Map<string, Model>();
  const direct: NewCarOffer[] = [];
  const addCards = (html: string, page: string): number => {
    if (site.read?.list) return direct.push(...site.read.list(html, page));
    const before = models.size + direct.length;
    for (const row of rows(strip(html), site.cards ?? [])) {
      const url = absolute(row.url, page);
      const name = row.name ?? (url ? nameFromUrl(url) : null);
      if (!isName(name) || (row.url && !url)) continue;
      const picture = absolute(row.picture, page);
      const card: NewCarOffer | null = row.price
        ? { brand: row.brand, name, version: isName(row.version) ? row.version : null, year: row.year, priceUsd: row.price, from: row.from, url: url ?? page, picture, info: row.info }
        : null;
      // Sin enlace propio, cada tarjeta es una oferta de la página de lista.
      if (!url) {
        if (card && !direct.some(item => item.name === card.name && item.priceUsd === card.priceUsd)) direct.push(card);
        continue;
      }
      const known = models.get(url);
      if (!known) models.set(url, { name, url, card, picture });
      else if (!known.card && card) models.set(url, { ...known, card, picture: known.picture ?? picture });
    }
    return models.size + direct.length - before;
  };

  for (const path of site.pages ?? []) {
    const url = new URL(path, site.origin).toString();
    const html = await read(url);
    if (html) addCards(html, url);
  }
  for (let page = 1; site.paged && page <= site.paged.last; page += 1) {
    const url = new URL(site.paged.path(page), site.origin).toString();
    const html = await read(url);
    if (!html || !addCards(html, url)) break;
  }
  for (const model of site.models ?? []) {
    const url = new URL(model.path, site.origin).toString();
    models.set(url, { name: model.name, url, card: null, picture: null });
  }

  const opens = !!site.versions || !!site.read?.model || !!site.openForPicture;
  for (const model of [...models.values()].slice(0, MAX_MODEL_PAGES + (opens ? 0 : 1_000))) {
    const html = opens ? await read(model.url) : null;
    const declared = html ? site.photo?.exec(html)?.[1] ?? null : null;
    const picture = model.picture
      ?? (html ? absolute(declared, model.url) ?? pagePicture(html, model.url) ?? pictureNaming(model.name, strip(html), model.url) : null);
    const versions = html && site.read?.model
      ? site.read.model(html, model.url).map(offer => ({ ...offer, name: model.name ?? offer.name, picture: offer.picture ?? picture }))
      : html && site.versions ? versionOffers(rows(strip(html), site.versions), model, picture) : [];
    if (versions.length) result.offers.push(...versions);
    else if (model.card) result.offers.push({ ...model.card, picture });
  }
  result.offers.push(...direct);
  result.note = failures.length ? `${failures.length} páginas sin leer (${failures[0]})` : result.offers.length ? null : "ninguna oferta reconocida";
  return result;
}

function versionOffers(found: readonly PatternRow[], model: Model, picture: string | null): NewCarOffer[] {
  const offer = (row: PatternRow, version: string | null, from: boolean): NewCarOffer => ({
    brand: model.card?.brand ?? null, name: model.name ?? "", version, year: row.year ?? model.card?.year ?? null,
    priceUsd: row.price!, from, url: model.url, picture: absolute(row.picture, model.url) ?? picture, info: row.info ?? model.card?.info ?? null,
  });
  const priced = found.filter(row => row.price);
  const named = priced.filter(row => isName(row.version));
  if (named.length) {
    const seen = new Set<string>();
    return named
      .filter(row => { const id = `${fold(row.version!)}|${row.price}`; return !seen.has(id) && !!seen.add(id); })
      .map(row => offer(row, row.version, row.from));
  }
  // Precios sin versión: vale el más bajo, que es el que el sitio llama «desde».
  const cheapest = [...priced].sort((a, b) => a.price! - b.price!)[0];
  return cheapest ? [offer(cheapest, null, cheapest.from || new Set(priced.map(row => row.price)).size > 1)] : [];
}

export async function readNewCarSites(readPage: PageReader, sites: readonly NewCarSite[] = NEW_CAR_SITES): Promise<NewCarSiteRead[]> {
  const reads: NewCarSiteRead[] = [];
  const queue = [...sites.entries()];
  await Promise.all(Array.from({ length: PARALLEL_SITES }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [index, site] = next;
      reads[index] = await readNewCarSite(site, readPage).catch((error: unknown): NewCarSiteRead => ({
        site, offers: [], requests: 0, note: `lector: ${error instanceof Error ? error.message.slice(0, 120) : "error"}`,
      }));
    }
  }));
  return reads;
}
