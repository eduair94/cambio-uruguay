import { fetchJson } from "../../retail/net";
import { ML_API_BASE } from "../../retail/sources/mercadolibre";
import { rentalDescription, rentalImages } from "../../rentals/details";
import { parseLocationLine, parseMoney } from "../../rentals/normalize";
import { collectPolycards } from "../../rentals/sources/mercadolibre";
import { ML_PAGE_SIZE, mlCount, mlPageMatches, mlParams, type MLSearchEvidence } from "../../rentals/sources/mercadolibreSearch";
import type { DepositoOp, DepositoReading } from "../types";
import type { DepositoHarvest } from "./shared";

/** "Depósitos y Galpones", rent and sale. */
export const ML_WAREHOUSE_CATEGORIES: ReadonlyArray<{ id: string; op: DepositoOp }> = [
  { id: "MLU455467", op: "alquiler" },
  { id: "MLU455468", op: "venta" },
];
const MAX_PAGES = 45;
const PAUSE_MS = 1_500;

type Card = ReturnType<typeof collectPolycards>[number];

/** "1.200 m² construidos": the shared reader stops at 5.000 and at four digits, right for a home. */
function surfaces(texts: readonly string[]): { builtM2: number | null; m2: number | null } {
  const read = (pattern: RegExp) => {
    const match = texts.map((text) => pattern.exec(text)).find(Boolean);
    return match ? parseMoney(match[1]!) : null;
  };
  return { builtM2: read(/(\d[\d.,]*)\s*m(?:2|²)\s*(?:cubiertos|construidos|edificados)/i), m2: read(/(\d[\d.,]*)\s*m(?:2|²)/i) };
}

/** The card's last-but-one place is sometimes the street: "Av. Aparicio Saravia", "Damasio Larrañaga 1080". A town may be "25 de Mayo". */
const STREET = /\d|^(?:av|avenida|bv|bulevar|calle|perimetral)\b|\b(?:ruta|camino|construidos)\b/i;
const neighborhoodOf = (name: string): string => (STREET.test(name) && !/^\d{1,2} de [a-z]+$/i.test(name) ? "" : name);

export function readMlWarehouse(card: Card, observedAt: string): DepositoReading | null {
  const category = ML_WAREHOUSE_CATEGORIES.find((row) => row.id === card.metadata?.category_id);
  const id = String(card.metadata?.id || "");
  if (!category || !/^MLU\d+$/.test(id)) return null;
  const part = (type: string) => card.components?.find((component) => component.type === type);
  const params = new URLSearchParams(String(card.metadata?.url_params || "").replace(/^\?/, ""));
  const title = rentalDescription(part("title")?.title?.text || params.get("title") || "", 300).replace(/\s+/g, " ");
  const currency = part("price")?.price?.current_price?.currency || params.get("currency_id");
  const amount = Number(part("price")?.price?.current_price?.value ?? params.get("price"));
  let url: URL;
  try { url = new URL(params.get("permalink") || ""); } catch { return null; }
  if (!title || !/(?:^|\.)mercadolibre\.com\.uy$/.test(url.hostname) || (currency !== "USD" && currency !== "UYU")) return null;
  url.search = ""; url.hash = ""; url.protocol = "https:";
  const texts = (part("attributes_list")?.attributes_list?.texts || []).map(String);
  const place = parseLocationLine(part("location")?.location?.text || params.get("location") || "");
  if (!place.department) return null;
  const bathrooms = texts.map((text) => /(\d{1,2})\s*bañ?os?/i.exec(text)?.[1]).find(Boolean);
  return {
    id: `mercadolibre:${id}:${category.op}`, source: "mercadolibre", op: category.op, url: url.href, title, description: "",
    amount: Number.isFinite(amount) && amount > 0 ? amount : null, currency, commonExpenses: null,
    ...surfaces(texts), landM2: null, bathrooms: bathrooms ? Number(bathrooms) : null,
    department: place.department, place: neighborhoodOf(place.neighborhood), within: "",
    images: rentalImages([params.get("picture") || params.get("thumbnail")]),
    // The card does not say who publishes.
    sellerName: "", sellerKey: "", sellerType: "desconocido", ownerDirect: false, publishedAt: null, observedAt,
  };
}

export interface MlHarvestOptions {
  /** Epoch ms after which no new page starts: the bridge is shared by every hourly job. */
  deadlineAt: number;
  fetchPage?: <T>(url: string) => Promise<T | null>;
  pauseMs?: number;
}

export async function harvestMlWarehouses(options: MlHarvestOptions): Promise<DepositoHarvest> {
  const fetchPage = options.fetchPage ?? (<T,>(url: string) => fetchJson<T>(url, { timeoutMs: 45_000, retries: 1, unthrottled: true }));
  const found = new Map<string, DepositoReading>(), notes: string[] = [];
  const lists = ML_WAREHOUSE_CATEGORIES.map((row) => ({ ...row, total: null as number | null, done: false, cards: 0 }));
  let pages = 0;
  // The two lists take turns, so a cut costs each its tail and not one of them everything.
  for (let page = 0; page < MAX_PAGES && lists.some((list) => !list.done) && Date.now() < options.deadlineAt; page++) {
    for (const list of lists) {
      if (list.done || Date.now() >= options.deadlineAt) continue;
      const offset = page * ML_PAGE_SIZE;
      const answer = await fetchPage<MLSearchEvidence & { components?: unknown }>(`${ML_API_BASE}/search?${mlParams({ category: list.id }, offset)}`);
      // With a category the bridge ignores the words. The search can drop the category and answer with everything: then it proves nothing.
      if (!answer || !mlPageMatches(answer, { category: list.id }, offset)) { list.done = true; notes.push(`${list.op}: página ${page + 1} sin leer`); continue; }
      pages++;
      list.total = mlCount(answer.paging?.total) ?? list.total;
      const cards = collectPolycards(answer.components ?? answer);
      list.cards += cards.length;
      const observedAt = new Date().toISOString();
      for (const card of cards) {
        const reading = card.metadata?.category_id === list.id ? readMlWarehouse(card, observedAt) : null;
        if (reading) found.set(reading.id, reading);
      }
      if (!cards.length || (list.total !== null && offset + ML_PAGE_SIZE >= list.total)) list.done = true;
      if (options.pauseMs !== 0) await new Promise((resolve) => setTimeout(resolve, options.pauseMs ?? PAUSE_MS));
    }
  }
  if (lists.some((list) => !list.done)) notes.push("corte por reloj");
  return {
    readings: [...found.values()], ok: found.size > 0, complete: lists.every((list) => list.done && list.total !== null && list.cards >= list.total * 0.95),
    note: [`${pages} páginas`, ...lists.map((list) => `${list.op}: ${list.cards} de ${list.total ?? "?"}`), ...notes].join(", "),
  };
}
