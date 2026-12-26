import * as cheerio from "cheerio";
import { advertiserClassification, ownerDirectDeclaration } from "../../rentals/advertiser";
import { casaswebReference, casaswebTitleNames, readCasaswebAdvertiser } from "../../rentals/casaswebContacts";
import { parseCasaswebImages, parseCasaswebPin } from "../../rentals/casaswebDetail";
import { rentalDescription, rentalImages } from "../../rentals/details";
import { fetchText } from "../../rentals/net";
import { canonicalDepartment, flatten, parseCurrency, parseMoney } from "../../rentals/normalize";
import { casaswebCardsUnrecognised, readCasaswebCard, readCasaswebPager } from "../../rentals/sources/casasweb";
import { HECTARE } from "../area";
import { landUnavailable } from "../facts";
import { readNumber } from "../text";
import type { LandPart, LandReading, LandReadOptions } from "../types";

const ORIGIN = "https://casasweb.com";
export const CASASWEB_LAND_STREAMS: readonly string[] = ["terrenos", "chacras", "campos"];
const clean = (value: string) => rentalDescription(value, 2_000).replace(/\s+/g, " ").trim();
const NO_PORTAL_FACTS = { financing: null, swap: null, seaView: null, sea: null, frontM: null, heightM: null } as const;

/** "720 m²", "100 ha": the one place where a portal writes the unit next to the figure. */
export function casaswebSurface(text: string): number | null {
  const match = /([\d.,]+)\s*(m\s*[2²]|ha\b|has\b|hect)/i.exec(text);
  const value = match ? readNumber(match[1]!) : null;
  return value === null || value <= 0 ? null : /^m/i.test(match![2]!) ? value : value * HECTARE;
}

export interface CasaswebLandPage {
  listings: LandReading[];
  withdrawn: string[];
  /** Cards on the page, publishable or not, and the adverts the portal counts in the whole list. */
  cards: number;
  total: number;
  /** `null` = the pager is there and does not say which page this is. */
  currentPage: number | null;
  nextUrl: string | null;
}

/** `null` = not the search page this reader knows, which is a failed page and never an empty one. */
export function readCasaswebLandPage(html: string, readAt: string, stream: string): CasaswebLandPage | null {
  const $ = cheerio.load(html);
  const count = clean($("body").text()).match(/([\d.,]+)\s+Resultados\b/i);
  if (!count || !$("select[id$=drpNegocio] option[value=V][selected]").length) return null;
  const listings: LandReading[] = [], withdrawn: string[] = [];
  let cards = 0, placed = 0;
  $("a[href]").each((_, node) => {
    const card = $(node), href = card.attr("href") || "";
    if (!/^\/?VENTA_[^/?#]+_[A-Z]{2,4}\d+$/.test(href) || !card.find(".item-info").length) return;
    cards++;
    const facts = readCasaswebCard(card);
    if (facts.neighborhood) placed++;
    const corner = card.find(".tipo-propiedad-zona small").eq(1);
    const reference = clean(corner.find("strong").text());
    if (!/^[A-Z]{2,4}\d{1,18}$/.test(reference) || !href.endsWith(`_${reference}`)) return;
    const id = `casasweb:${reference}`, title = clean(card.find(".item-title h3").text());
    if (landUnavailable(title, "")) { withdrawn.push(id); return; }
    const type = flatten(facts.declaredType);
    const department = canonicalDepartment(clean(corner.clone().find("strong").remove().end().text()));
    const prices = card.find(".item-precio .precio").filter((_, item) => /^VENTA$/i.test(clean($(item).find("h3").text())));
    const heading = prices.first().find("h2");
    const currency = parseCurrency(clean(heading.find("small").text()));
    const amount = parseMoney(clean(heading.clone().children().remove().end().text()));
    if (!title || !["terreno", "chacra", "campo"].includes(type) || !department || prices.length !== 1 || !currency || !amount) return;
    const url = new URL(href, ORIGIN).href, sellerName = clean(card.parent().find(".card-footer h3").text());
    listings.push({
      id, source: "casasweb", stream, url, title, description: "", rural: type !== "terreno", amount, currency,
      declared: casaswebSurface(clean(card.find(".tipo-propiedad-zona small").eq(0).text())), builtM2: null, portal: { ...NO_PORTAL_FACTS },
      department, place: facts.neighborhood, area: "", address: "", geo: null,
      images: rentalImages([card.find("img.card-img").attr("src")]),
      sellerName, sellerKey: sellerName ? `casasweb:${flatten(sellerName)}` : "",
      advertiser: { sellerType: advertiserClassification({ title }).sellerType }, publishedAt: null, lastSeen: readAt,
    });
  });
  if (casaswebCardsUnrecognised(cards, placed)) return null;
  return { listings, withdrawn, cards, total: Number(count[1]!.replace(/[.,]/g, "")), ...readCasaswebPager($) };
}

/** The advert's own page: description, dollars confirmed, surface with its unit, map point and photos. */
export function readCasaswebLandDetail(html: string, card: LandReading, readAt: string): LandReading | null {
  const reference = casaswebReference(card.id);
  const $ = cheerio.load(html);
  if (!reference || !casaswebTitleNames($("title").text(), reference)) return null;
  const headings = $("h2").toArray().map(node => clean($(node).text())).filter(text => /^Venta\s/i.test(text));
  const match = headings.length === 1 ? /^Venta\s+(USD|U\$S|US\$|\$)\s*([\d.,]+)$/i.exec(headings[0]!) : null;
  const currency = match ? parseCurrency(match[1]!) : null, amount = match ? parseMoney(match[2]!) : null;
  const title = rentalDescription($("h1").first().text(), 500).replace(/\s+/g, " ");
  const heading = $("h3").filter((_, node) => /^Descripción$/i.test($(node).text().trim())).first();
  if (!currency || !amount || !title || !heading.length) return null;
  const body = heading.parent().clone(); body.find("h3").remove();
  const description = rentalDescription(body.html(), 8_000);
  const facts = $("ul.cw-detalles li").toArray().map(node => clean($(node).text()));
  const surface = facts.map(text => /^Area total\s*:\s*(.+)$/i.exec(text)?.[1]).find(Boolean);
  const built = facts.map(text => /^Metros edificados\s*:\s*(.+)$/i.exec(text)?.[1]).find(Boolean);
  const pin = parseCasaswebPin(html, card.id), images = parseCasaswebImages(html);
  const advert = { title, description }, { detailTriedAt: _tried, ...known } = card;
  return {
    ...known, title, description, amount, currency,
    declared: (surface ? casaswebSurface(surface) : null) ?? card.declared, builtM2: built ? casaswebSurface(built) : null,
    geo: pin ? { lat: pin.latitude, lng: pin.longitude } : null,
    images: images.length ? images.slice(0, 30) : card.images,
    advertiser: readCasaswebAdvertiser(html, { listingId: card.id, url: card.url, title }, readAt) || {
      sellerType: advertiserClassification(advert).sellerType, ownerDirect: ownerDirectDeclaration(advert, card.url, readAt),
    },
    detailReadAt: readAt,
  };
}

/** Days until an advert's own page is asked again, and until one that said nothing is tried again. */
export const CASASWEB_DETAIL_DAYS = 10;
export const CASASWEB_RETRY_DAYS = 3;
/** Pages read again in one run, the oldest first: a month of adverts never expires on the same day. */
const REFRESH = 80;
const NEVER = new Date(0).toISOString();

/**
 * A card keeps what its own page said until that page is read again: the advert stays published if
 * the portal does not answer. When the card changed its price or title, its page goes first.
 */
export function keepCasaswebDetail(previous: LandReading | undefined, card: LandReading): LandReading {
  if (!previous) return card;
  if (!previous.detailReadAt) return { ...card, ...(previous.detailTriedAt ? { detailTriedAt: previous.detailTriedAt } : {}) };
  const { stream, url, title, amount, currency, department, place, sellerName, sellerKey, lastSeen } = card;
  const kept = { ...previous, stream, url, amount, currency, department, place, sellerName, sellerKey, lastSeen };
  if (previous.amount === amount && previous.currency === currency && flatten(previous.title) === flatten(title)) return kept;
  const { detailTriedAt: _tried, ...changed } = kept;
  return { ...changed, title, detailReadAt: NEVER };
}

/** Which adverts need their own page now: the ones nobody read, and then the ones read longest ago. */
export function casaswebDetailQueue(rows: readonly LandReading[], now: number, refresh: number): { first: LandReading[]; again: LandReading[] } {
  const old = (at: string | undefined, days: number) => !at || Date.parse(at) < now - days * 86_400_000;
  const due = rows.filter(row => old(row.detailTriedAt, CASASWEB_RETRY_DAYS) && old(row.detailReadAt, CASASWEB_DETAIL_DAYS));
  return {
    first: due.filter(row => !row.detailReadAt),
    again: due.filter(row => row.detailReadAt).sort((a, b) => a.detailReadAt!.localeCompare(b.detailReadAt!)).slice(0, refresh),
  };
}

export interface CasaswebLandOptions extends LandReadOptions {
  /** What is stored of an advert: its page is not asked again while it is fresh. */
  known: (id: string) => LandReading | undefined;
}

/** The three lists of the portal, each with the own pages of the adverts that need theirs read. */
export async function* readCasaswebLands(options: CasaswebLandOptions): AsyncGenerator<LandPart> {
  const now = options.now || (() => new Date()), started = now().getTime();
  const limit = options.maxDurationMs ?? 60 * 60_000;
  const fetchPage = options.fetchPage || ((url: string) => fetchText(url, { timeoutMs: 25_000, retries: 1 }));
  const late = () => now().getTime() - started >= limit;
  let refresh = REFRESH, silent = 0, unread = 0;
  for (const stream of [...options.whole, ...(options.newest ? CASASWEB_LAND_STREAMS.filter(id => !options.whole.includes(id)) : [])]) {
    const whole = options.whole.includes(stream), rows = new Map<string, LandReading>(), withdrawn = new Set<string>(), visited = new Set<string>();
    let url: string | null = `${ORIGIN}/venta/${stream}`, total = 0, seen = 0, pages = 0, failed = 0;
    while (url && !visited.has(url) && !late() && (whole || !visited.size)) {
      visited.add(url); pages++;
      const html: string | null = await fetchPage(url).catch(() => null);
      const page: CasaswebLandPage | null = html ? readCasaswebLandPage(html, now().toISOString(), stream) : null;
      // A pager that does not say where we are cannot say that the list ended either.
      if (!page || page.currentPage !== visited.size) { failed++; break; }
      total = Math.max(total, page.total); seen += page.cards;
      for (const row of page.listings) rows.set(row.id, keepCasaswebDetail(options.known(row.id), row));
      page.withdrawn.forEach(id => withdrawn.add(id));
      url = page.nextUrl;
    }
    withdrawn.forEach(id => rows.delete(id));
    const { first, again } = casaswebDetailQueue([...rows.values()], now().getTime(), refresh);
    let asked = 0;
    for (const card of [...first, ...again]) {
      if (late() || silent >= 5 || unread >= 10) break;
      const html = await fetchPage(card.url).catch(() => null);
      asked++;
      if (card.detailReadAt) refresh--;
      silent = html ? 0 : silent + 1;
      const detail = html ? readCasaswebLandDetail(html, card, now().toISOString()) : null;
      if (html) unread = detail ? 0 : unread + 1;
      // Also when it did not answer: a few dead pages at the head of the queue would stop every run at the same place.
      rows.set(card.id, detail ?? { ...card, detailTriedAt: now().toISOString() });
    }
    if (pages) yield {
      source: "casasweb", stream, readAt: now().toISOString(), listings: [...rows.values()], withdrawn: [...withdrawn], total, seen,
      whole: whole && !failed && !url && seen >= total * 0.97 - 2, pages, failed, pending: Math.max(0, first.length - asked),
      note: failed ? `${failed} páginas sin respuesta` : silent >= 5 ? "las fichas no contestan" : unread >= 10 ? "las fichas no se entienden" : late() ? "sin tiempo" : "",
    };
  }
}
