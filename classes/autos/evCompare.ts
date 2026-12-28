// What ages in /comparar-autos-electricos-uruguay and nobody else reads: the units sold each month and
// the importers' own pages. Prices are not here, currency-autos-0km already brings them every day.
//
// The data sheet of each car is written by hand in app/utils/electricCarCompare.ts and a page never
// rewrites it: what a car has is checked by a person. This only notices that a page changed, so the
// comparison can say it and somebody reviews it. PURE: the requests come in through `readPage`.
import { robotsAllows } from "../bankosbrands/site";
import { strip } from "./newWeb/pattern";
import type { PageReader } from "./newWeb/harvest";

export const EV_COMPARE_META_KEY = "uy-ev-compare";
export const EV_SALES_URL = "https://electricos.uy/vehiculos/mas-vendidos";

export interface EvSource {
  /** `marketSlug` of the 0 km catalogue, the same as EV_MODELS in the app. */
  slug: string;
  /** Its row in the sales ranking. */
  sold: RegExp;
  page: string;
  /** The part of the page about this car: the rest is menus and the other models with their prices. */
  from: RegExp;
  until: RegExp;
  /** Every version the page names. Over the whole page: a renewed model arrives as another card. */
  names: RegExp;
}

export const EV_SOURCES: readonly EvSource[] = [
  {
    slug: "byd-yuan-plus", sold: /yuan plus|atto 3/i, page: "https://byd.com.uy/autos/byd-yuan-plus/",
    from: /\|Reservar\|/, until: /\|También te puede interesar\|/, names: /\|(BYD (?:YUAN PLUS|ATTO 3)[^|]{0,20})(?=\|)/gi,
  },
  {
    slug: "gac-aion-v", sold: /aion v\b/i, page: "https://www.gacmotor.uy/modelos/aionV",
    from: /\|PRECIOS\|COLORES\|/, until: /\|Solicitar Test Drive\|/, names: /\|(AION V [^|]*?) USD/gi,
  },
  {
    slug: "gwm-5", sold: /ora 0?5\b/i, page: "https://gwm.com.uy/modelos/ora-5",
    from: /\|El SUV 100% eléctrico/, until: /\|Elegí tu color\|/, names: /\|(ORA 0?5 [^|]+)(?=\|)/g,
  },
  {
    slug: "geely-ex5", sold: /ex5\b/i, page: "https://geely.com.uy/modelo/ex5/",
    from: /\|ESPECIFICACIONES\|/, until: /\|Solicita una prueba de manejo\|/, names: /versi[oó]n (\p{Lu}\p{L}+(?: y \p{Lu}\p{L}+)?)/gu,
  },
];

// -- Units sold ------------------------------------------------------------------------------------

export interface EvSales {
  /** «2026-11» */
  month: string;
  readAt: string;
  /** Units of the last car of the ranking: whoever is missing sold that or less. */
  floor: number;
  /** By slug; null = not in the ranking. A slug that is missing could not be told apart. */
  units: Record<string, number | null>;
  /** The row also counts a hybrid sold under the same name. */
  mixed: string[];
}

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "se(?:p)?tiembre", "octubre", "noviembre", "diciembre"];
const MIN_ROWS = 8;
const MAX_UNITS = 5_000;

/** The newest month of the ranking: «|Noviembre de 2026|·|Ventas por modelo, ACAU|…|1|Geely EX2|100% eléctrico|387|unidades|». */
export function parseEvSales(html: string, readAt: string): EvSales {
  const text = strip(html).replace(/\|→[^|]*(?=\|)/g, "");
  const header = /\|(\p{L}+) de (20\d\d)\|·\|Ventas por modelo, ACAU\|/iu.exec(text);
  const number = header ? MONTHS.findIndex(name => new RegExp(`^${name}$`, "i").test(header[1]!)) + 1 : 0;
  if (!header || !number) throw new Error("the ranking does not say its month");
  const month = `${header[2]}-${String(number).padStart(2, "0")}`;
  if (month >= readAt.slice(0, 7)) throw new Error(`the ranking says ${month}, a month that has not ended`);

  const ranking = text.slice(header.index).split("|Meses anteriores|")[0]!;
  const rows = [...ranking.matchAll(/\|(\d{1,2})\|([^|]+)\|([^|]*(?:eléctrico|híbrido)[^|]*)\|([\d.]+)\|unidades(?=\|)/giu)]
    .map(([, place, name, kind, units]) => ({ place: Number(place), name: name!, kind: kind!, units: Number(units!.replace(/\./g, "")) }));
  const ordered = rows.every((row, index) => row.place === index + 1 && row.units > 0 && row.units <= (rows[index - 1]?.units ?? MAX_UNITS));
  if (rows.length < MIN_ROWS || !ordered) throw new Error(`the ranking has ${rows.length} readable rows`);

  const sales: EvSales = { month, readAt, floor: rows.at(-1)!.units, units: {}, mixed: [] };
  for (const { slug, sold } of EV_SOURCES) {
    const own = rows.filter(row => sold.test(row.name));
    if (own.length > 1) continue;
    sales.units[slug] = own[0]?.units ?? null;
    if (own[0] && /híbrido/i.test(own[0].kind)) sales.mixed.push(slug);
  }
  return sales;
}

// -- The importers' pages ----------------------------------------------------------------------------

export interface EvSheet {
  facts: string[];
  /** Last day the page said `facts`. */
  readAt: string;
  changedAt: string | null;
  /** A different reading, until a second one says the same: half a page is not a change. */
  pending: string[] | null;
}

const MIN_FACTS = 5;
const FIGURE = /\d[\d.,]*\s?(?:km|kwh|kw|hp|cv|nm|airbags|adas|años|mm|litros|l|s)(?![\p{L}\d])/giu;

/** Versions, figures with their unit and PDF files of the page, without order or repetition. Prices are left out. */
export function evFacts(source: EvSource, html: string): string[] {
  const text = strip(html);
  const start = text.search(source.from);
  const length = start < 0 ? -1 : text.slice(start).search(source.until);
  if (length <= 0) throw new Error("the page no longer has the part about this car");
  const own = text.slice(start, start + length);
  const facts = [
    ...[...text.matchAll(source.names)].map(match => match[1]!.trim().toLowerCase()),
    ...[...own.matchAll(/→[^|]*\/([^|/]+\.pdf)/gi)].map(match => match[1]!),
    ...[...own.replace(/→[^|]*|▣[^|]*/g, "").replace(/\|/g, " ").matchAll(FIGURE)].map(match => match[0].toLowerCase().replace(/\s+/g, " ")),
  ];
  const unique = [...new Set(facts)].sort();
  if (unique.length < MIN_FACTS) throw new Error(`the page has ${unique.length} readable figures`);
  return unique;
}

const same = (a: readonly string[], b: readonly string[] | null): boolean => !!b && a.length === b.length && a.every((fact, index) => fact === b[index]);

export function nextSheet(previous: EvSheet | undefined, facts: string[], at: string): EvSheet {
  if (!previous) return { facts, readAt: at, changedAt: null, pending: null };
  if (same(facts, previous.facts)) return { ...previous, readAt: at, pending: null };
  return same(facts, previous.pending) ? { facts, readAt: at, changedAt: at, pending: null } : { ...previous, pending: facts };
}

// -- The daily reading -------------------------------------------------------------------------------

export interface EvCompareMeta {
  sales: EvSales | null;
  sheets: Record<string, EvSheet>;
  /** The oldest of the four readings, null while one is missing: what classes/freshness watches. */
  sheetsReadAt: string | null;
}

export interface EvChange {
  slug: string;
  page: string;
  added: string[];
  removed: string[];
}

/** One page at a time, each on its own: what fails keeps its last good reading and that reading's date. */
export async function readEvCompare(
  previous: EvCompareMeta | null,
  readPage: PageReader,
  at: string
): Promise<{ meta: EvCompareMeta; changes: EvChange[]; failures: string[]; read: number }> {
  const failures: string[] = [];
  const changes: EvChange[] = [];
  let read = 0;
  const attempt = async (label: string, url: string, use: (html: string) => void): Promise<void> => {
    try {
      const { origin, pathname } = new URL(url);
      if (!robotsAllows((await readPage(`${origin}/robots.txt`)).body ?? "", pathname)) throw new Error("robots.txt no longer allows it");
      const page = await readPage(url);
      if (page.body === null) throw new Error(page.failure ?? "no answer");
      use(page.body);
      read += 1;
    } catch (error) {
      failures.push(`${label}: ${error instanceof Error ? error.message : error}`);
    }
  };

  let sales = previous?.sales ?? null;
  await attempt("sales", EV_SALES_URL, html => {
    const next = parseEvSales(html, at);
    if (sales && next.month < sales.month) throw new Error(`the ranking went back to ${next.month}`);
    sales = next;
  });

  const sheets: Record<string, EvSheet> = { ...previous?.sheets };
  for (const source of EV_SOURCES) {
    await attempt(source.slug, source.page, html => {
      const before = sheets[source.slug];
      const next = nextSheet(before, evFacts(source, html), at);
      sheets[source.slug] = next;
      if (before && next.changedAt !== before.changedAt)
        changes.push({
          slug: source.slug, page: source.page,
          added: next.facts.filter(fact => !before.facts.includes(fact)),
          removed: before.facts.filter(fact => !next.facts.includes(fact)),
        });
    });
  }
  const readings = EV_SOURCES.map(({ slug }) => sheets[slug]?.readAt ?? "").sort();
  return { meta: { sales, sheets, sheetsReadAt: readings[0] || null }, changes, failures, read };
}

/** The Telegram notice. Telegram reads Markdown: an underscore of a file name would break the message. */
export const evChangeMessage = (changes: readonly EvChange[]): string =>
  [
    "Cambió la página de un importador. Hay que revisar /comparar-autos-electricos-uruguay:",
    ...changes.map(({ page, added, removed }) => `${page}\nAhora dice: ${added.join(", ") || "nada nuevo"}\nYa no dice: ${removed.join(", ") || "nada"}`),
  ].join("\n\n").replace(/[_*`[\]]/g, " ");
