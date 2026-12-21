// Autopartes Gil: el listado público de su depósito (~29.650 piezas usadas, 24 por página). Cada
// tarjeta trae todo lo que hace falta —pieza, auto, años, número OEM, SKU, precio y foto—, así que no se
// abre ninguna ficha.
//
// Su API de tienda contesta 403 a los programas y NO se usa. Su robots.txt deja abiertos a propósito
// `/productos/` y las fichas, cierra los filtros y cuenta que el sitio ya se saturó una vez: por eso una
// página cada 2,5 s y sólo una parte del catálogo por corrida (`nextPage` sigue donde quedó la anterior).
import * as cheerio from "cheerio";
import { fetchText, sleep } from "../../rentals/net";
import type { PartSystem } from "../pieces";
import type { RawPart } from "../types";

export const GIL_BASE = "https://autopartesgil.com/productos/";
export const GIL_USER_AGENT = "CambioUruguayBot/1.0 (+https://cambio-uruguay.com/repuestos-de-autos-uruguay)";
const MAX_FAILURES = 4;

const CATEGORY_SYSTEM: ReadonlyArray<[RegExp, PartSystem]> = [
  [/carroceria|techo/, "carroceria"], [/alumbrado/, "iluminacion"], [/electricidad/, "electricidad"],
  [/suspension|direccion/, "suspension"], [/cambio|embrague/, "transmision"], [/motor|admision|escape/, "motor"],
  [/climatizacion/, "climatizacion"], [/interior/, "interior"],
];

export interface GilPage {
  parts: RawPart[];
  /** La última página del listado, según su paginador. */
  lastPage: number | null;
}

/**
 * La marca es la primera palabra del subtítulo («CITROEN XSARA…»). Sólo cuenta si el diccionario de autos
 * no reconoce ninguna; una pieza sin auto («AERO JUEGO LLANTAS») no tiene marca de auto.
 */
function brandOf(subtitle: string): string | null {
  const word = /^[\p{L}-]{3,}/u.exec(subtitle)?.[0] ?? "";
  return !word || /^(?:aero|universal|generic[oa]|vari[oa]s|juego)$/i.test(word) ? null : word[0]!.toUpperCase() + word.slice(1).toLowerCase();
}

/** "$U 18.000" → 18000; "U$S 250" → 250 dólares. */
export function gilPrice(text: string): { amount: number; currency: "UYU" | "USD" } | null {
  const match = /(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?/.exec(text);
  if (!match) return null;
  const amount = Number(`${match[1]!.replace(/\./g, "")}.${match[2] ?? "0"}`);
  return amount > 0 ? { amount, currency: /u\$s|us\$|usd/i.test(text) ? "USD" : "UYU" } : null;
}

export function parseGilPage(html: string): GilPage {
  const $ = cheerio.load(html);
  const parts: RawPart[] = [];
  $("li.product").each((_, node) => {
    const card = $(node);
    const link = card.find("a.woocommerce-LoopProduct-link").first();
    const meta = (name: string) => {
      const value = card.find(`.apg-product-${name}`).first().clone();
      value.find(".apg-label").remove();
      return value.text().replace(/\s+/g, " ").trim();
    };
    const titles = card.find("h2.woocommerce-loop-product__title");
    const title = titles.last().text().trim() || titles.first().text().trim();
    const sku = meta("sku") || String(card.find("[data-product_sku]").attr("data-product_sku") ?? "");
    const href = link.attr("href") ?? "";
    const classes = card.attr("class") ?? "";
    if (!title || !sku || !href || /\boutofstock\b/.test(classes)) return;
    // Una oferta trae el precio viejo en <del>; vale el que se cobra.
    const priceNode = card.find(".price").first();
    const price = gilPrice((priceNode.find("ins").length ? priceNode.find("ins") : priceNode).text());
    const category = /product_cat-(\S+)/.exec(classes)?.[1] ?? "";
    const subtitle = meta("subtitle");
    parts.push({
      source: "gil",
      sourceId: sku,
      title,
      carText: subtitle || null,
      brand: brandOf(subtitle),
      yearText: meta("year") || null,
      oem: meta("oem") || null,
      systemHint: CATEGORY_SYSTEM.find(([pattern]) => pattern.test(category))?.[1] ?? null,
      url: href,
      image: card.find("img").first().attr("src") ?? null,
      price: price?.amount ?? null,
      currency: price?.currency ?? "UYU",
      condition: "usado",
      sellerName: "Autopartes Gil",
      department: "Montevideo",
    });
  });
  const pages = $("a.page-numbers, span.page-numbers").map((_, node) => Number($(node).text().replace(/\D/g, ""))).get();
  const lastPage = Math.max(0, ...pages.filter(value => Number.isInteger(value) && value > 0));
  return { parts, lastPage: lastPage || null };
}

export interface GilHarvest {
  /** Dónde sigue la corrida siguiente. */
  nextPage: number;
  read: number;
  requests: number;
  ok: boolean;
  note: string | null;
}

/**
 * Lee `maxPages` páginas desde `startPage` y vuelve a la primera al llegar al final. `onBatch` guarda de a
 * tramos: una corrida cortada por un deploy no pierde lo leído.
 */
export async function harvestGil(options: {
  startPage: number;
  maxPages: number;
  gapMs: number;
  maxDurationMs: number;
  onBatch: (parts: RawPart[], nextPage: number) => Promise<void>;
  batchPages?: number;
  fetchPage?: (url: string) => Promise<string | null>;
}): Promise<GilHarvest> {
  const fetchPage = options.fetchPage ?? (url => fetchText(url, {
    timeoutMs: 40_000, retries: 1, headers: { "user-agent": GIL_USER_AGENT, accept: "text/html" },
  }));
  const started = Date.now();
  const batchPages = options.batchPages ?? 25;
  let page = Math.max(1, options.startPage);
  let lastPage: number | null = null;
  let failures = 0;
  let requests = 0;
  let read = 0;
  let note: string | null = null;
  let batch: RawPart[] = [];
  const flush = async (next: number) => {
    if (batch.length) await options.onBatch(batch, next);
    batch = [];
  };
  while (requests < options.maxPages) {
    if (Date.now() - started >= options.maxDurationMs) { note = "presupuesto de tiempo agotado"; break; }
    if (requests > 0 && options.gapMs > 0) await sleep(options.gapMs);
    const html = await fetchPage(page === 1 ? GIL_BASE : `${GIL_BASE}page/${page}/`);
    requests++;
    const result = html ? parseGilPage(html) : null;
    if (!result?.parts.length) {
      // El catálogo se achicó y esta página ya no existe: se vuelve al principio, no es una falla.
      if (lastPage === null && page > 1 && failures === 0) { failures++; page = 1; continue; }
      if (++failures >= MAX_FAILURES) { note = "el listado dejó de contestar"; break; }
      page++;
      continue;
    }
    failures = 0;
    lastPage = result.lastPage ?? lastPage;
    batch.push(...result.parts);
    read += result.parts.length;
    page = lastPage !== null && page >= lastPage ? 1 : page + 1;
    if (requests % batchPages === 0) await flush(page);
  }
  await flush(page);
  return { nextPage: page, read, requests, ok: read > 0 && failures < MAX_FAILURES, note };
}
