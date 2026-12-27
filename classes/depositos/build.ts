// From the portals' adverts to the rows of the directory: price, surface, facts, repeated adverts, and
// the typical asking prices of each page.
import { percentile } from "../precios/plausibility";
import { flatten } from "../rentals/normalize";
import { measure, plain, readNumber } from "../terrenos/text";
import { depositoFacts, depositoKind, depositoRejected, pricePlusVat } from "./facts";
import type { DepositoKind, DepositoOp, DepositoReading, DepositoRow, DepositoSource, DepositoSummaryRow, DepositoZoneRow } from "./types";

/**
 * Dollars. Outside it the number is not the price of that thing. Rents are per month. Measured on
 * InfoCasas, 26/12/2026: the cheapest whole rent was US$ 215 and the cheapest building US$ 89.000;
 * under them there were only fillers ("1", "70", "1.111.111") and prices per m².
 */
const PRICE_USD: Readonly<Record<DepositoOp, Readonly<Record<"baulera" | "resto", readonly [number, number]>>>> = {
  alquiler: { baulera: [10, 1_000], resto: [75, 150_000] },
  venta: { baulera: [500, 60_000], resto: [15_000, 40_000_000] },
};
/** Dollars per m². Outside it, price and surface are not of the same thing: the surface is dropped. */
const USD_M2: Readonly<Record<DepositoOp, readonly [number, number]>> = { alquiler: [0.6, 40], venta: [40, 6_000] };

const within = (value: number, [low, high]: readonly [number, number]): boolean => value >= low && value <= high;

/** "1", "1111", "9999999", "123456": what a form gets when the advertiser does not want to say the price. */
const isFiller = (amount: number): boolean => amount <= 1 || /^(\d)\1{3,}$/.test(String(amount)) || /^1234567?8?9?$/.test(String(amount));

const M2 = "(?:m2|mts2?|mt2|metros(?: cuadrados)?|m\\b)";
const LAND = "(?:terreno|predio|padron|lote|parque|total de)";

/** The building's surface the title gives; `null` when it gives none, or several and none is marked. */
function titleSurface(title: string, portal: number | null, land: number | null): number | null {
  const text = plain(title);
  const all: number[] = [];
  for (const match of text.matchAll(new RegExp(`(\\d[\\d.,]*)\\s*${M2}`, "g"))) {
    const value = readNumber(match[1]!), at = match.index;
    if (value === null || value < 8 || value > 200_000) continue;
    const before = text.slice(Math.max(0, at - 22), at), after = text.slice(at + match[0].length, at + match[0].length + 22);
    if (/^\s*(?:de )?(?:constru|edific|cubiert|techad)/.test(after)) return value;
    if (new RegExp(`\\b${LAND}\\s*(?:de|:)?\\s*$`).test(before) || new RegExp(`^\\s*(?:de )?${LAND}`).test(after)) continue;
    // "10 m de altura", "20 mts de frente", "a 500 metros de la ruta", "2 de 400 m2 cada uno".
    if (/^\s*(?:de (?:altura|frente|fondo|alto|largo|ancho|la|ruta)\b|alto|lineales|del\b|cada un|c\/u)/.test(after) || /\b(?:a|altura|frente)\s*$/.test(before)) continue;
    if (!all.includes(value)) all.push(value);
  }
  if (all.length === 1) {
    // "10.303 m2" over a building of 1.286: nobody marked it, and it is the plot.
    const plot = portal !== null && portal >= 50 && (all[0] === land ? portal !== land : all[0]! >= portal * 4);
    return plot ? null : all[0]!;
  }
  const sum = all.reduce((total, value) => total + value, 0);
  return portal !== null && (all.includes(portal) || sum === portal) ? portal : null;
}

/** Only when neither the title nor the portal says it. */
const textSurface = (description: string): number | null => measure(plain(description), [
  new RegExp(`(\\d[\\d.,]*)\\s*${M2}\\s*(?:de )?(?:construid|edificad|cubiert|techad)`, "g"),
  new RegExp(`\\b(?:galpon|deposito|nave|local|superficie (?:construida|cubierta|edificada|total)|area (?:construida|cubierta|edificada))(?: industrial| logistico)?\\s*(?:de|:|es de|con|aprox\\.?)?\\s*(?:unos )?(\\d[\\d.,]*)\\s*${M2}(?! de (?:altura|frente|fondo))`, "g"),
], 8, 200_000);

const PER_M2 = /(?:\bpor|\bel|\bx|\/|\bcada)\s*(?:m2|mt2|metro(?: cuadrado)?)\b/;

export interface DepositoFigures {
  price: number | null;
  priceUsd: number | null;
  perM2: boolean;
  m2: number | null;
  usdM2: number | null;
}

export function depositoFigures(reading: DepositoReading, kind: DepositoKind, usdUyu: number): DepositoFigures {
  const portal = reading.builtM2 ?? reading.m2;
  let m2 = titleSurface(reading.title, portal, reading.landM2) ?? portal ?? textSurface(reading.description);
  if (m2 !== null && (m2 < 1 || m2 > 200_000)) m2 = null;
  const usd = (amount: number) => (reading.currency === "USD" ? amount : amount / usdUyu);
  const none: DepositoFigures = { price: null, priceUsd: null, perM2: false, m2, usdM2: null };
  const { amount } = reading, range = PRICE_USD[reading.op][kind === "baulera" ? "baulera" : "resto"];
  if (amount === null || isFiller(amount)) return none;

  // "US$ 5" for a 2.000 m² building is the price of one of them, when the advert says so.
  if (!within(usd(amount), range)) {
    const said = PER_M2.test(plain(`${reading.title}\n${reading.description}`));
    if (kind === "baulera" || !said || !within(usd(amount), USD_M2[reading.op])) return none;
    const usdM2 = usd(amount), total = m2 === null ? null : amount * m2;
    return total !== null && within(usd(total), range)
      ? { price: Math.round(total), priceUsd: Math.round(usd(total)), perM2: true, m2, usdM2: round(usdM2) }
      : { ...none, perM2: true, usdM2: round(usdM2) };
  }
  const priceUsd = usd(amount);
  if (m2 !== null && kind !== "baulera" && !within(priceUsd / m2, USD_M2[reading.op])) {
    // The title or the portal measured the plot, or another building: the other figure may still fit.
    const other = [portal, reading.m2, textSurface(reading.description)].find((value) => value !== null && value !== m2 && within(priceUsd / value, USD_M2[reading.op]));
    m2 = other ?? null;
  }
  return { price: Math.round(amount), priceUsd: Math.round(priceUsd), perM2: false, m2, usdM2: m2 === null ? null : round(priceUsd / m2) };
}
const round = (value: number): number => (value < 100 ? Math.round(value * 10) / 10 : Math.round(value));

const DESCRIPTION_MAX = 900;
/** Lines that say who to call and what the agency charges, not what the place is like. */
const SIGNATURE = /^\W*(?:(?:inmobiliaria|xintel)\b.*|lo \d+|.*\b(?:propiedades|negocios inmobiliarios|bienes raices|inmobiliaria)\b\W*(?:ofrece|vende|alquila|presenta)?)\W*$/;
const NOT_THE_PLACE = /\b(?:corredor|contacto|contact[ae]|whats ?app|tel(?:efono)?s?|cel(?:ular)?|asesor[ae]?|agente|comision|honorarios|colegas|consult[ae]s?|coordin[ae]|visit[ae]s?|eximiend|exime a|codigo|cod|ref)\b/;
export function publicDescription(text: string, sellerName = ""): string {
  const seller = plain(sellerName).trim();
  const says = (line: string): boolean => {
    const flat = plain(line);
    if (!/[a-z0-9]/.test(flat) || line.includes("***") || NOT_THE_PLACE.test(flat)) return false;
    // A short line with nothing but who sells it.
    return line.length > 60 || !(SIGNATURE.test(flat) || (seller.length > 3 && flat.replace(/[^a-z0-9 ]+/g, "").trim() === seller));
  };
  const kept = text.split("\n").map((line) => line.trim()).filter(says).join("\n");
  if (kept.length <= DESCRIPTION_MAX) return kept;
  const cut = kept.slice(0, DESCRIPTION_MAX);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), DESCRIPTION_MAX - 60)).trim()}…`;
}

const PLACELESS = new Set(["venta", "alquiler", "vende", "alquila", "galpon", "galpones", "deposito", "depositos", "local", "industrial", "logistico", "logistica", "uruguay", "montevideo", "con", "para", "ideal", "m2", "mts", "sobre", "los", "las", "del"]);
const words = (title: string): Set<string> => new Set(flatten(title).split(/[^a-z0-9]+/).filter((word) => word.length > 2 && !PLACELESS.has(word)));
function alike(a: string, b: string): boolean {
  const left = words(a), right = words(b), small = Math.min(left.size, right.size);
  return small > 1 && [...left].filter((word) => right.has(word)).length / small >= 0.6;
}

interface Candidate { row: DepositoRow; sellerKey: string }
/** InfoCasas says the most of each place, and Mercado Libre's card only its title. */
const DETAIL: Readonly<Record<DepositoSource, number>> = { infocasas: 0, casasweb: 1, mercadolibre: 2 };

/**
 * The same place announced twice: same operation, department and price, and then the same surface with
 * the seller, the barrio or the title in common, or the very same title. Units of one complex at one
 * price and size count as one offer.
 */
function sameProperty(a: Candidate, b: Candidate): boolean {
  if (flatten(a.row.title) === flatten(b.row.title)) return true;
  if (a.row.m2 === null || b.row.m2 === null || Math.abs(a.row.m2 - b.row.m2) > Math.max(a.row.m2, b.row.m2) * 0.01) return false;
  return (a.sellerKey !== "" && a.sellerKey === b.sellerKey) || alike(a.row.title, b.row.title) ||
    (a.row.place !== null && b.row.place !== null && flatten(a.row.place) === flatten(b.row.place));
}

function fold(candidates: readonly Candidate[]): { rows: DepositoRow[]; folded: string[] } {
  const groups = new Map<string, Candidate[]>(), folded: string[] = [];
  const order = [...candidates].sort((a, b) => DETAIL[a.row.source] - DETAIL[b.row.source] || a.row.listingId.localeCompare(b.row.listingId));
  for (const candidate of order) {
    const { op, department, priceUsd, title, m2 } = candidate.row;
    // Without a price only the surface tells two buildings apart, and only between equal titles.
    const key = `${op}|${department}|${priceUsd ?? `sin precio ${m2} ${flatten(title)}`}`;
    const group = groups.get(key) ?? [];
    const twin = group.find((other) => sameProperty(other, candidate));
    if (twin) {
      folded.push(candidate.row.listingId);
      if (twin.row.others.length < 5 && twin.row.url !== candidate.row.url) twin.row.others.push({ source: candidate.row.source, url: candidate.row.url });
      if (!twin.row.image) { twin.row.image = candidate.row.image; twin.row.images = candidate.row.images; }
    } else groups.set(key, [...group, candidate]);
  }
  return { rows: [...groups.values()].flat().map(({ row }) => row), folded };
}

export interface DepositosBuilt {
  rows: DepositoRow[];
  /** Read today and not published: their stored rows, if any, have to go. */
  unpublished: string[];
  dropped: { rechazado: number; repetido: number };
}

export function buildDepositos(readings: readonly DepositoReading[], usdUyu: number): DepositosBuilt {
  const rejected: string[] = [];
  const candidates = readings.flatMap((reading): Candidate[] => {
    if (depositoRejected(reading.title)) { rejected.push(reading.id); return []; }
    const kind = depositoKind(reading.title), figures = depositoFigures(reading, kind, usdUyu);
    const expenses = reading.commonExpenses && (reading.commonExpenses.currency === "USD" ? reading.commonExpenses.amount : reading.commonExpenses.amount / usdUyu);
    return [{
      sellerKey: reading.sellerKey,
      row: {
        listingId: reading.id, op: reading.op, kind, source: reading.source, url: reading.url, title: reading.title,
        description: publicDescription(reading.description, reading.sellerName), image: reading.images[0] ?? null, images: reading.images,
        ...figures, currency: reading.currency, plusVat: pricePlusVat(reading.title, reading.description),
        // A figure above the rent is the rent typed again, or a year of it.
        expensesUsd: reading.op === "alquiler" && expenses && expenses >= 5 && figures.priceUsd !== null && expenses < figures.priceUsd ? Math.round(expenses) : null,
        landM2: reading.landM2 !== null && reading.landM2 >= 20 && reading.landM2 !== figures.m2 ? Math.round(reading.landM2) : null,
        department: reading.department, place: reading.place || null, within: reading.within || null,
        sellerName: reading.sellerType === "inmobiliaria" ? reading.sellerName || null : null, ownerDirect: reading.ownerDirect,
        others: [], publishedAt: reading.publishedAt, firstSeen: reading.observedAt.slice(0, 10), lastSeen: reading.observedAt.slice(0, 10),
        ...depositoFacts(reading.title, reading.description, reading.bathrooms),
      },
    }];
  });
  const { rows, folded } = fold(candidates);
  return { rows, unpublished: [...rejected, ...folded], dropped: { rechazado: rejected.length, repetido: folded.length } };
}

/** Under this many adverts a typical price describes who happened to publish, not the market. */
export const MIN_SUMMARY_SAMPLE = 8;
export const SIZES: ReadonlyArray<readonly [string, string, number, number]> = [
  ["150", "Hasta 150 m²", 0, 150],
  ["400", "151 a 400 m²", 150, 400],
  ["1000", "401 a 1.000 m²", 400, 1_000],
  ["3000", "1.001 a 3.000 m²", 1_000, 3_000],
  ["mas", "Más de 3.000 m²", 3_000, Infinity],
];

const priced = (rows: readonly DepositoRow[]): DepositoRow[] =>
  rows.filter((row) => row.kind !== "baulera" && row.priceUsd !== null && row.m2 !== null && row.usdM2 !== null);

/** The price per m² of each neighbourhood or town with enough adverts, the ones with most first. */
export function zonesOf(rows: readonly DepositoRow[]): DepositoZoneRow[] {
  const groups = new Map<string, DepositoRow[]>();
  for (const row of priced(rows)) {
    if (!row.place) continue;
    const key = `${row.op}|${row.department}|${row.place}`;
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const middle = (values: number[]) => round(percentile(values.sort((a, b) => a - b), 0.5));
  return [...groups.values()]
    .filter((group) => group.length >= MIN_SUMMARY_SAMPLE)
    .map((group) => ({
      op: group[0]!.op, department: group[0]!.department, place: group[0]!.place!,
      usdM2: middle(group.map((row) => row.usdM2!)), m2: Math.round(middle(group.map((row) => row.m2!))), n: group.length,
    }))
    .sort((a, b) => b.n - a.n || a.place.localeCompare(b.place, "es"));
}

export function summaryOf(rows: readonly DepositoRow[]): DepositoSummaryRow[] {
  const usable = priced(rows);
  const quartiles = (values: number[]) => {
    const sorted = values.sort((a, b) => a - b);
    const [p25, median, p75] = [0.25, 0.5, 0.75].map((at) => round(percentile(sorted, at)));
    return { p25: p25!, median: median!, p75: p75! };
  };
  return (["alquiler", "venta"] as const).flatMap((op) =>
    ([["total", "Todos", 0, Infinity], ...SIZES] as const).flatMap(([size, label, over, upTo]) => {
      const slice = usable.filter((row) => row.op === op && row.m2! > over && row.m2! <= upTo);
      return slice.length < MIN_SUMMARY_SAMPLE ? [] : [{ op, size, label, usdM2: quartiles(slice.map((row) => row.usdM2!)), usd: quartiles(slice.map((row) => row.priceUsd!)), n: slice.length }];
    })
  );
}
