import { infoCasasAdvertiser } from "../../rentals/advertiser";
import { rentalDescription, rentalImages } from "../../rentals/details";
import { fetchText } from "../../rentals/net";
import { canonicalDepartment, DEPARTMENTS, flatten, parseCurrency } from "../../rentals/normalize";
import { readInfoCasasSalePage, type InfoCasasSaleRow } from "../../propertyopportunities/sales";
import type { DepositoOp, DepositoReading } from "../types";
import { type DepositoHarvest, type HarvestOptions, type PropertyLists, WAREHOUSE_LISTS } from "./shared";

const ORIGIN = "https://www.infocasas.com.uy";
const USER_AGENT = "CambioUruguayBot/1.0 (+https://cambio-uruguay.com; commercial property directory; contact via site)";
const OPERATION: Readonly<Record<string, DepositoOp>> = { "1": "venta", "2": "alquiler" };
/** The two warehouse lists had 39 pages on 26/12/2026, and the shops for sale of Montevideo 64 on 30/12. */
const MAX_PAGES = 100;

interface InfoCasasWarehouseRow extends InfoCasasSaleRow {
  pausd?: unknown;
}

const positive = (value: unknown): number | null => {
  const parsed = typeof value === "boolean" || value === null || value === "" ? NaN : Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};
const on = (value: unknown): boolean => value === true || value === 1 || value === "1";
/** Names the portal uses when the advertiser picked no place. */
const NO_PLACE = new Set(["zona rural", "rural", "otras", "otros", "otra"]);

export function readInfoCasasWarehouse(row: InfoCasasWarehouseRow, observedAt: string, type = WAREHOUSE_LISTS.infocasas.type): DepositoReading | null {
  const id = String(row.id || ""), op = OPERATION[String(row.operation_type_id)];
  if (!/^\d{1,18}$/.test(id) || !op || flatten(String(row.property_type?.name || "")) !== type) return null;
  if (row.active === false || row.active === 0 || on(row.deleted) || on(row.sold) || on(row.pausd)) return null;
  const title = rentalDescription(row.title, 300).replace(/\s+/g, " ");
  const description = rentalDescription(row.description);
  const department = canonicalDepartment(String(row.locations?.state?.[0]?.name || ""));
  const country = flatten(String(row.locations?.country?.[0]?.name || ""));
  const currency = parseCurrency(String(row.price?.currency?.name || ""));
  if (!title || !department || (country && country !== "uruguay")) return null;
  let url: URL;
  try {
    url = new URL(String(row.link || ""), ORIGIN);
    if (url.origin !== ORIGIN || url.username || url.password || url.pathname.split("/").filter(Boolean).pop() !== id) return null;
    url.search = ""; url.hash = "";
  } catch { return null; }
  const hidden = on(row.hidePrice) || on(row.price?.hidePrice);
  const places = (Array.isArray(row.locations?.neighbourhood) ? row.locations!.neighbourhood! : []).slice(0, 2)
    .map((node) => rentalDescription(node?.name, 120))
    .filter((name) => name && !NO_PLACE.has(flatten(name)) && !(department === "Montevideo" && flatten(name) === "montevideo"));
  const expenses = positive(row.commonExpenses?.amount), expensesCurrency = parseCurrency(String(row.commonExpenses?.currency?.name || ""));
  const lat = Number(row.latitude), lng = Number(row.longitude);
  const advertiser = infoCasasAdvertiser(row.owner, { url: url.href, title, description, observedAt });
  return {
    id: `infocasas:${id}:${op}`, source: "infocasas", op, url: url.href, title, description,
    amount: hidden || !currency ? null : positive(row.price?.amount), currency: currency ?? "USD",
    commonExpenses: expenses && expensesCurrency ? { amount: expenses, currency: expensesCurrency } : null,
    builtM2: positive(row.m2Built), m2: positive(row.m2), landM2: positive(row.m2Terrain),
    bathrooms: positive(row.bathrooms), department, place: places[0] ?? "", within: places[1] ?? "",
    ...(lat >= -35.1 && lat <= -30 && lng >= -58.5 && lng <= -53 ? { geo: { lat, lng } } : {}),
    images: rentalImages([row.img, ...(Array.isArray(row.images) ? row.images.map((item) => item?.image) : [])]).slice(0, 12),
    sellerName: advertiser.sellerType === "inmobiliaria" ? rentalDescription(row.owner?.name, 120).replace(/\s+/g, " ") : "",
    sellerKey: row.owner?.id ? `infocasas:${String(row.owner.id)}` : "",
    sellerType: advertiser.sellerType, ownerDirect: Boolean(advertiser.ownerDirect),
    publishedAt: typeof row.created_at === "string" && /^\d{4}-\d{2}-\d{2}$/.test(row.created_at) ? row.created_at : null,
    observedAt,
  };
}

/** robots.txt forbids `/venta/*-y-*` and allows the ones that end in `treinta-y-tres`. */
export const infoCasasWarehouseUrl = (op: DepositoOp, page: number, path = WAREHOUSE_LISTS.infocasas.path, department = ""): string =>
  `${ORIGIN}/${op}/${path}${department && `/${flatten(department).replace(/\s+/g, "-")}`}${page > 1 ? `/pagina${page}` : ""}?order=3`;

/** Every list, newest first, to its end. A page is asked twice; six in a row with no answer is the portal down. */
export async function harvestInfoCasasWarehouses(options: HarvestOptions = {}, lists: PropertyLists = WAREHOUSE_LISTS): Promise<DepositoHarvest> {
  const now = options.now ?? (() => new Date()), started = now().getTime(), limit = options.maxDurationMs ?? 25 * 60_000;
  const fetchPage = options.fetchPage ?? ((url: string) => fetchText(url, { timeoutMs: 40_000, retries: 0, headers: { "user-agent": USER_AGENT } }));
  const found = new Map<string, DepositoReading>(), notes: string[] = [];
  const { path, type, byDepartment } = lists.infocasas;
  let pages = 0, failed = 0, inARow = 0, complete = true;
  const stopped = () => inARow >= 6 || now().getTime() - started >= limit;
  for (const op of lists.ops) {
    let listed = 0, advertised = 0;
    for (const department of byDepartment ? DEPARTMENTS : [""]) {
      let last = 1, total = 0;
      const seen = new Set<string>();
      for (let page = 1; page <= Math.min(last, MAX_PAGES); page++) {
        if (stopped()) { complete = false; break; }
        let parsed = null;
        for (let attempt = 0; attempt < 2 && !parsed; attempt++) {
          const html = await fetchPage(infoCasasWarehouseUrl(op, page, path, department)).catch(() => null);
          const answer = html ? readInfoCasasSalePage(html) : null;
          // A list the portal does not know answers with everything: each page proves it is this one.
          const own = answer?.rows.every((row) => OPERATION[String(row.operation_type_id)] === op && (!department || canonicalDepartment(String(row.locations?.state?.[0]?.name || "")) === department));
          if (answer && own && (answer.currentPage === page || (department && answer.total === 0))) parsed = answer;
        }
        if (!parsed) { failed++; inARow++; complete = false; continue; }
        pages++; inARow = 0;
        last = Math.max(last, parsed.lastPage); total = Math.max(total, parsed.total);
        for (const row of parsed.rows) {
          seen.add(String(row.id));
          const reading = readInfoCasasWarehouse(row, now().toISOString(), type);
          if (reading) found.set(reading.id, reading);
        }
      }
      listed += seen.size; advertised += total;
    }
    notes.push(`${op}: ${listed} de ${advertised}`);
  }
  if (stopped()) notes.push(inARow >= 6 ? "el portal dejó de contestar" : "corte por reloj");
  if (failed) notes.push(`${failed} páginas sin respuesta`);
  return { readings: [...found.values()], ok: found.size > 0, complete, note: `${pages} páginas, ${notes.join(", ")}` };
}
