import * as cheerio from "cheerio";
import { advertiserClassification, ownerDirectDeclaration } from "../../rentals/advertiser";
import { casaswebReference, casaswebTitleNames, readCasaswebAdvertiser } from "../../rentals/casaswebContacts";
import { parseCasaswebImages, parseCasaswebPin } from "../../rentals/casaswebDetail";
import { rentalDescription, rentalImages } from "../../rentals/details";
import { fetchText } from "../../rentals/net";
import { canonicalDepartment, flatten, parseCurrency, parseMoney } from "../../rentals/normalize";
import { casaswebCardsUnrecognised, readCasaswebCard, readCasaswebPager } from "../../rentals/sources/casasweb";
import { HECTARE } from "../area";
import { readNumber } from "../text";
import type { LandHarvest, LandReading, LandStream } from "../types";
import type { LandHarvestOptions } from "./infocasas";

const ORIGIN = "https://casasweb.com";
export const CASASWEB_LAND_SECTIONS = ["terrenos", "chacras", "campos"] as const;
const clean = (value: string) => rentalDescription(value, 2_000).replace(/\s+/g, " ").trim();
const NO_PORTAL_FACTS = { financing: null, swap: null, seaView: null, sea: null, frontM: null, heightM: null } as const;

/** "720 m²", "100 ha": the one place where a portal writes the unit next to the figure. */
export function casaswebSurface(text: string): number | null {
  const match = /([\d.,]+)\s*(m\s*[2²]|ha\b|has\b|hect)/i.exec(text);
  const value = match ? readNumber(match[1]!) : null;
  return value === null || value <= 0 ? null : /^m/i.test(match![2]!) ? value : value * HECTARE;
}

export interface CasaswebLandPage { listings: LandReading[]; withdrawn: string[]; nextUrl: string | null; total: number }

/** `null` = not the search page this reader knows, which is a failed page and never an empty one. */
export function readCasaswebLandPage(html: string, readAt: string): CasaswebLandPage | null {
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
    if (/\b(?:reservad[oa]|vendid[oa])\b/i.test(title)) { withdrawn.push(id); return; }
    const type = flatten(facts.declaredType);
    const department = canonicalDepartment(clean(corner.clone().find("strong").remove().end().text()));
    const prices = card.find(".item-precio .precio").filter((_, item) => /^VENTA$/i.test(clean($(item).find("h3").text())));
    const heading = prices.first().find("h2");
    const currency = parseCurrency(clean(heading.find("small").text()));
    const amount = parseMoney(clean(heading.clone().children().remove().end().text()));
    if (!title || !["terreno", "chacra", "campo"].includes(type) || !department || prices.length !== 1 || !currency || !amount) return;
    const url = new URL(href, ORIGIN).href, sellerName = clean(card.parent().find(".card-footer h3").text());
    listings.push({
      id, source: "casasweb", url, title, description: "", rural: type !== "terreno", amount, currency,
      declared: casaswebSurface(clean(card.find(".tipo-propiedad-zona small").eq(0).text())), builtM2: null, portal: { ...NO_PORTAL_FACTS },
      department, place: facts.neighborhood, area: "", address: "", geo: null,
      images: rentalImages([card.find("img.card-img").attr("src")]),
      sellerName, sellerKey: sellerName ? `casasweb:${flatten(sellerName)}` : "",
      advertiser: { sellerType: advertiserClassification({ title }).sellerType }, publishedAt: null, lastSeen: readAt,
    });
  });
  if (casaswebCardsUnrecognised(cards, placed)) return null;
  return { listings, withdrawn, total: Number(count[1]!.replace(/[.,]/g, "")), nextUrl: readCasaswebPager($).nextUrl };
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
  const advert = { title, description };
  return {
    ...card, title, description, amount, currency,
    declared: (surface ? casaswebSurface(surface) : null) ?? card.declared, builtM2: built ? casaswebSurface(built) : null,
    geo: pin ? { lat: pin.latitude, lng: pin.longitude } : null,
    images: images.length ? images.slice(0, 30) : card.images,
    advertiser: readCasaswebAdvertiser(html, { listingId: card.id, url: card.url, title }, readAt) || {
      sellerType: advertiserClassification(advert).sellerType, ownerDirect: ownerDirectDeclaration(advert, card.url, readAt),
    },
    detailReadAt: readAt,
  };
}

/** Days a detail stays good while its card says the same price and title. */
export const CASASWEB_DETAIL_DAYS = 20;

/** A card that did not change keeps what its own page said; one that did waits for a new reading. */
export function keepCasaswebDetail(previous: LandReading | undefined, card: LandReading): LandReading {
  if (card.detailReadAt || !previous?.detailReadAt) return card;
  if (previous.amount !== card.amount || previous.currency !== card.currency || flatten(previous.title) !== flatten(card.title)) return card;
  if (Date.parse(previous.detailReadAt) < Date.parse(card.lastSeen) - CASASWEB_DETAIL_DAYS * 86_400_000) return card;
  return { ...previous, place: card.place, department: card.department, lastSeen: card.lastSeen };
}

export interface CasaswebLandOptions extends LandHarvestOptions {
  /** What the last runs already read, by id: their pages are not asked again. */
  known?: ReadonlyMap<string, LandReading>;
  maxDetails?: number;
}

export async function harvestCasaswebLand(options: CasaswebLandOptions): Promise<LandHarvest> {
  const now = options.now || (() => new Date()), started = now().getTime();
  const limit = options.maxDurationMs ?? 12 * 60_000;
  const fetchPage = options.fetchPage || ((url: string) => fetchText(url, { timeoutMs: 25_000, retries: 1 }));
  const rows = new Map<string, LandReading>(), withdrawn = new Set<string>(), streams: LandStream[] = [];
  let pagesRequested = 0, failedPages = 0;
  const late = () => now().getTime() - started >= limit;
  for (const section of CASASWEB_LAND_SECTIONS) {
    const ids = new Set<string>(), visited = new Set<string>();
    let url: string | null = `${ORIGIN}/venta/${section}`, total = 0, failed = false;
    while (url && !visited.has(url) && !late() && (options.mode === "full" || visited.size < 1)) {
      visited.add(url); pagesRequested++;
      const html: string | null = await fetchPage(url).catch(() => null);
      const page: CasaswebLandPage | null = html ? readCasaswebLandPage(html, now().toISOString()) : null;
      if (!page) { failedPages++; failed = true; break; }
      total = Math.max(total, page.total);
      for (const row of page.listings) { ids.add(row.id); rows.set(row.id, keepCasaswebDetail(options.known?.get(row.id), row)); }
      page.withdrawn.forEach(id => { ids.add(id); withdrawn.add(id); });
      url = page.nextUrl;
    }
    // Cards this reader refuses (no price, two prices) are not in `ids`: the end of the list is what counts.
    streams.push({ id: section, total, read: ids.size, complete: options.mode === "full" && !failed && !url });
  }
  let details = 0, refused = 0, inARow = 0;
  for (const card of [...rows.values()].filter(row => !row.detailReadAt)) {
    if (details >= (options.maxDetails ?? 250) || late() || inARow >= 5) break;
    details++;
    const html = await fetchPage(card.url).catch(() => null);
    inARow = html ? 0 : inARow + 1;
    const detail = html ? readCasaswebLandDetail(html, card, now().toISOString()) : null;
    if (detail) rows.set(card.id, detail); else refused++;
    options.onProgress?.(pagesRequested + details, rows.size);
  }
  withdrawn.forEach(id => rows.delete(id));
  const pending = [...rows.values()].filter(row => !row.detailReadAt).length;
  return {
    source: "casasweb", mode: options.mode, readAt: now().toISOString(), listings: [...rows.values()], withdrawn: [...withdrawn], streams,
    complete: options.mode === "full" && streams.every(stream => stream.complete), pagesRequested, failedPages,
    note: `${details} fichas leídas${refused ? `, ${refused} sin datos` : ""}${pending ? `, ${pending} por leer` : ""}`,
  };
}
