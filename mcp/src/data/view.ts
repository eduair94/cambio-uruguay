// Any answer of the site, cut to what a model can read: long lists keep a few rows, and what stays out is
// named with its section, so the next call can ask for it.

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

export interface ViewInput {
  /** Dotted path inside the answer: "data.models". */
  section?: string;
  /** Only rows with all these words. */
  find?: string;
  /** First row of the lists. */
  offset?: number;
  limit?: number;
}

export interface Cut {
  section: string;
  total: number;
  shown: number;
  /** The rows shown are the newest ones, at the end of the list. */
  newest?: boolean;
}

export interface View {
  value: Json;
  cuts: Cut[];
}

/** What fits in one answer, in characters. */
export const MAX_CHARS = 9_000;
/** An object with more keys than this is a list with names. */
const MAX_KEYS = 40;
const MAX_TEXT = 4_000;
/** Rows of each list, from the most to the least: the first that fits is used. */
const STEPS = [
  { rows: 20, text: 600, depth: 6 },
  { rows: 10, text: 300, depth: 6 },
  { rows: 6, text: 240, depth: 6 },
  { rows: 4, text: 200, depth: 6 },
  { rows: 3, text: 160, depth: 4 },
  { rows: 2, text: 120, depth: 3 },
  { rows: 1, text: 80, depth: 2 },
] as const;

const NOISE = /^(_id|__v|images?|imageUrl|photos?|logo|logoUrl|icon|thumb(nail)?|cover|hists?|returns|geometry)$/;
const DATED = ["date", "day", "d", "from", "periodo", "month", "mes", "vigenteDesde"];

const isRecord = (value: unknown): value is { [key: string]: Json } => !!value && typeof value === "object" && !Array.isArray(value);
const fold = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** A step inside a value. Undefined when there is nothing there. */
function step(value: Json | undefined, key: string): Json | undefined {
  if (Array.isArray(value)) return /^\d+$/.test(key) ? value[Number(key)] : undefined;
  return isRecord(value) && Object.hasOwn(value, key) ? value[key] : undefined;
}

export const sectionOf = (value: Json, path: string | undefined): Json | undefined =>
  path ? path.split(".").reduce<Json | undefined>(step, value) : value;

/** The sections somebody can ask for from here. */
export const sectionNames = (value: Json): string[] => (isRecord(value) ? Object.keys(value).filter((key) => value[key] !== null && typeof value[key] === "object") : []);

/** A dated series written from old to new: its last rows are the ones worth showing. */
function growsWithTime(rows: readonly Json[]): boolean {
  const first = rows[0];
  const last = rows.at(-1);
  if (rows.length < 2 || !isRecord(first) || !isRecord(last)) return false;
  return DATED.some((key) => {
    const [a, b] = [first[key], last[key]];
    return typeof a === "string" && typeof b === "string" && /^\d{4}-\d{2}/.test(a) && /^\d{4}-\d{2}/.test(b) && a < b;
  });
}

/** Keeps the rows with every word, in the first list found on each branch. */
function filterRows(value: Json, words: readonly string[], named = ""): Json {
  const has = (row: Json, name = "") => {
    const text = fold(`${name} ${JSON.stringify(row)}`);
    return words.every((word) => text.includes(word));
  };
  if (Array.isArray(value)) return value.filter((row) => has(row, named));
  if (!isRecord(value)) return value;
  const entries = Object.entries(value);
  if (entries.length > MAX_KEYS) return Object.fromEntries(entries.filter(([key, row]) => has(row, key)));
  return Object.fromEntries(entries.map(([key, row]) => [key, filterRows(row, words)]));
}

export function viewOf(answer: Json, input: ViewInput = {}): View {
  const words = fold(input.find ?? "").split(/\s+/).filter(Boolean);
  const source = words.length ? filterRows(answer, words) : answer;
  let view: View = { value: null, cuts: [] };
  for (const [turn, { rows, text, depth }] of STEPS.entries()) {
    const cuts: Cut[] = [];
    // Rows of the lists that were asked for; the ones inside each row keep the step's own size.
    const wanted = input.limit ? Math.max(1, Math.floor(input.limit / 2 ** turn)) : rows;

    const shorten = (value: Json, path: string, left: number, outer: boolean): Json => {
      if (typeof value === "string") {
        const max = outer ? MAX_TEXT : text;
        return value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value;
      }
      // 0.15002818822831498 says no more than 0.150028.
      if (typeof value === "number") return Number.isInteger(value) ? value : Number(value.toPrecision(6));
      if (value === null || typeof value === "boolean") return value;
      const list = Array.isArray(value);
      const entries = Object.entries(value).filter(([key, item]) => list || (item !== null && !NOISE.test(key)));
      const isList = list || entries.length > MAX_KEYS;
      if (!left) {
        if (!entries.length) return list ? [] : {};
        cuts.push({ section: path, total: entries.length, shown: 0 });
        return list ? `[${entries.length} filas]` : `{${entries.length} datos}`;
      }
      let shown = entries;
      if (isList) {
        // The offset belongs to the list that was asked for, not to the ones inside each row.
        const from = outer ? input.offset : undefined;
        const size = outer ? wanted : rows;
        const newest = from === undefined && list && entries.length > size && growsWithTime(value);
        shown = newest ? entries.slice(-size) : entries.slice(from ?? 0, (from ?? 0) + size);
        if (shown.length < entries.length) cuts.push({ section: path, total: entries.length, shown: shown.length, ...(newest && { newest }) });
      }
      const result = shown.map(([key, item]) => [key, shorten(item, path ? `${path}.${key}` : key, left - 1, outer && !isList)] as const);
      return list ? result.map(([, item]) => item) : Object.fromEntries(result);
    };

    view = { value: shorten(source, input.section ?? "", depth, true), cuts };
    if (JSON.stringify(view.value).length <= MAX_CHARS) break;
  }
  return view;
}
