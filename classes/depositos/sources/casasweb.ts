import * as cheerio from "cheerio";
import { advertiserClassification } from "../../rentals/advertiser";
import { casaswebReference, casaswebTitleNames } from "../../rentals/casaswebContacts";
import { parseCasaswebImages } from "../../rentals/casaswebDetail";
import { rentalDescription, rentalImages } from "../../rentals/details";
import { fetchText } from "../../rentals/net";
import { canonicalDepartment, flatten, parseCurrency, parseMoney } from "../../rentals/normalize";
import { casaswebCardsUnrecognised, readCasaswebCard, readCasaswebPager } from "../../rentals/sources/casasweb";
import { casaswebSurface } from "../../terrenos/sources/casasweb";
import type { DepositoOp, DepositoReading } from "../types";
import { type DepositoHarvest, type HarvestOptions, type PropertyLists, WAREHOUSE_LISTS } from "./shared";

const ORIGIN = "https://casasweb.com";
const MAX_PAGES = 40;
const clean = (value: string) => rentalDescription(value, 2_000).replace(/\s+/g, " ").trim();

export interface CasaswebWarehousePage {
  readings: DepositoReading[];
  cards: number;
  total: number;
  currentPage: number | null;
  nextUrl: string | null;
}

/** `null` = not the search page this reader knows, which is a failed page and never an empty one. */
export function readCasaswebWarehousePage(html: string, op: DepositoOp, observedAt: string, types = WAREHOUSE_LISTS.casasweb.types): CasaswebWarehousePage | null {
  const $ = cheerio.load(html), letter = op === "venta" ? "V" : "A";
  const count = clean($("body").text()).match(/([\d.,]+)\s+Resultados\b/i);
  if (!count || !$(`select[id$=drpNegocio] option[value=${letter}][selected]`).length) return null;
  const readings: DepositoReading[] = [];
  let cards = 0, placed = 0;
  $("a[href]").each((_, node) => {
    const card = $(node), href = card.attr("href") || "";
    // An advert let AND sold is "ALQUILER_VENTA_…" in both lists.
    if (!/^\/?(?:VENTA|ALQUILER)_[^/?#]+_[A-Z]{2,4}\d+$/.test(href) || !card.find(".item-info").length) return;
    cards++;
    const facts = readCasaswebCard(card);
    if (facts.neighborhood) placed++;
    const corner = card.find(".tipo-propiedad-zona small").eq(1);
    const reference = clean(corner.find("strong").text());
    if (!/^[A-Z]{2,4}\d{1,18}$/.test(reference) || !href.endsWith(`_${reference}`)) return;
    const title = clean(card.find(".item-title h3").text());
    const department = canonicalDepartment(clean(corner.clone().find("strong").remove().end().text()));
    if (!title || !department || !types.includes(flatten(facts.declaredType))) return;
    const label = new RegExp(`^${op}$`, "i");
    const prices = card.find(".item-precio .precio").filter((_, item) => label.test(clean($(item).find("h3").text())));
    const heading = prices.first().find("h2");
    // A rent prints "$ MES 150.000": the currency is the first small, the period the last.
    const currency = parseCurrency(clean(heading.find("small").first().text()));
    const amount = parseMoney(clean(heading.clone().children().remove().end().text()));
    const sellerName = clean(card.parent().find(".card-footer h3").text());
    readings.push({
      id: `casasweb:${reference}:${op}`, source: "casasweb", op, url: new URL(href, ORIGIN).href, title, description: "",
      amount: prices.length === 1 && currency ? amount : null, currency: currency ?? "USD", commonExpenses: null,
      builtM2: facts.builtArea, m2: facts.legacyArea, landM2: facts.totalArea, bathrooms: null,
      department, place: facts.neighborhood, within: "", images: rentalImages([card.find("img.card-img").attr("src")]),
      sellerName, sellerKey: sellerName ? `casasweb:${flatten(sellerName)}` : "",
      sellerType: advertiserClassification({ title, agencyPositive: Boolean(sellerName) }).sellerType, ownerDirect: false,
      publishedAt: null, observedAt,
    });
  });
  if (casaswebCardsUnrecognised(cards, placed)) return null;
  return { readings, cards, total: Number(count[1]!.replace(/[.,]/g, "")), ...readCasaswebPager($) };
}

/** What the advert's own page adds to its card. `null` = it is not this advert's page. */
export function readCasaswebWarehouseDetail(html: string, card: DepositoReading): DepositoReading | null {
  const reference = casaswebReference(card.id.split(":").slice(0, 2).join(":"));
  const $ = cheerio.load(html);
  if (!reference || !casaswebTitleNames($("title").text(), reference)) return null;
  const heading = $("h3").filter((_, node) => /^Descripción$/i.test($(node).text().trim())).first();
  if (!heading.length) return null;
  const body = heading.parent().clone(); body.find("h3").remove();
  const facts = $("ul.cw-detalles li").toArray().map((node) => clean($(node).text()));
  const field = (label: RegExp): string => facts.map((text) => label.exec(text)?.[1]).find(Boolean) ?? "";
  const images = parseCasaswebImages(html);
  const expenses = /^(U\$S|USD|US\$|\$)\s*([\d.,]+)/i.exec(field(/^Gastos comunes\s*:\s*(.+)$/i));
  const amount = expenses ? parseMoney(expenses[2]!) : null, currency = expenses ? parseCurrency(expenses[1]!) : null;
  return {
    ...card, description: rentalDescription(body.html(), 8_000),
    builtM2: casaswebSurface(field(/^Metros edificados\s*:\s*(.+)$/i)) ?? card.builtM2,
    landM2: casaswebSurface(field(/^Area total\s*:\s*(.+)$/i)) ?? card.landM2,
    bathrooms: Number(/^\d+/.exec(field(/^Baños\s*:\s*(.+)$/i))?.[0]) || null,
    commonExpenses: amount && currency ? { amount, currency } : null,
    images: images.length ? images.slice(0, 12) : card.images,
  };
}

/** Every list (235 warehouses on 26/12/2026) and, if asked, each advert's own page. Without it, the card alone. */
export async function harvestCasaswebWarehouses(options: HarvestOptions = {}, lists: PropertyLists = WAREHOUSE_LISTS): Promise<DepositoHarvest> {
  const now = options.now ?? (() => new Date()), started = now().getTime(), limit = options.maxDurationMs ?? 25 * 60_000;
  const fetchPage = options.fetchPage ?? ((url: string) => fetchText(url, { timeoutMs: 25_000, retries: 1 }));
  const late = () => now().getTime() - started >= limit;
  const found = new Map<string, DepositoReading>(), notes: string[] = [];
  let pages = 0, complete = true;
  for (const op of lists.ops) for (const list of lists.casasweb.paths) {
    let url: string | null = `${ORIGIN}/${op}/${list}`, cards = 0, total = 0;
    for (let page = 1; url && page <= MAX_PAGES; page++) {
      const html: string | null = late() ? null : await fetchPage(url).catch(() => null);
      const read: CasaswebWarehousePage | null = html ? readCasaswebWarehousePage(html, op, now().toISOString(), lists.casasweb.types) : null;
      if (!read || read.currentPage !== page) { complete = false; notes.push(`${op}/${list}: página ${page} sin leer`); break; }
      pages++; cards += read.cards; total = Math.max(total, read.total);
      for (const reading of read.readings) found.set(reading.id, { ...reading, partial: true });
      url = read.nextUrl;
    }
    if (cards < total * 0.97 - 2) complete = false;
  }
  let detailed = 0, silent = 0;
  for (const card of lists.casasweb.details ? [...found.values()] : []) {
    if (late() || silent >= 5) break;
    const html = await fetchPage(card.url).catch(() => null);
    const detail = html ? readCasaswebWarehouseDetail(html, card) : null;
    silent = detail ? 0 : silent + 1;
    if (detail) { detailed++; found.set(card.id, { ...detail, partial: false }); }
  }
  if (silent >= 5) notes.push("las fichas no contestan");
  return { readings: [...found.values()], ok: found.size > 0, complete, note: [`${pages} páginas`, `${detailed} de ${found.size} fichas`, ...notes].join(", ") };
}
