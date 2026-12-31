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
  /** Numbers, in the whole answer, of the rows shown when they are not the first ones: `section` names a row by it. */
  rows: { section: string; numbers: string[] }[];
  /** Section of the first text that ends in "…" because it did not fit. */
  clipped?: string;
  /** Character where a text asked for by its section goes on. */
  next?: number;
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

const hasWords = (row: Json, name: string, words: readonly string[]): boolean => {
  const text = fold(`${name} ${JSON.stringify(row)}`);
  return words.every((word) => text.includes(word));
};

export function viewOf(answer: Json, input: ViewInput = {}): View {
  const words = fold(input.find ?? "").split(/\s+/).filter(Boolean);
  // A text that was asked for by its section is read on from a character, as a list is from a row.
  if (typeof answer === "string") {
    const from = input.offset ?? 0;
    const end = from + MAX_CHARS - 1_000;
    return { value: answer.slice(from, end), cuts: [], rows: [], ...(end < answer.length && { clipped: input.section ?? "", next: end }) };
  }
  let view: View = { value: null, cuts: [], rows: [] };
  for (const [turn, { rows, text, depth }] of STEPS.entries()) {
    const cuts: Cut[] = [];
    const numbered: View["rows"] = [];
    let clipped: string | undefined;
    // Rows of the lists that were asked for; the ones inside each row keep the step's own size.
    const wanted = input.limit ? Math.max(1, Math.floor(input.limit / 2 ** turn)) : rows;

    // `outer`: not inside a list yet. The words, the offset and the limit are for that first list. Its rows
    // keep the number they have in the whole answer, which is how `section` names them.
    const shorten = (value: Json, path: string, left: number, outer: boolean): Json => {
      if (typeof value === "string") {
        const max = outer ? MAX_TEXT : text;
        if (value.length <= max) return value;
        clipped ??= path;
        return `${value.slice(0, max - 1).trimEnd()}…`;
      }
      // 0.15002818822831498 says no more than 0.150028.
      if (typeof value === "number") return Number.isInteger(value) ? value : Number(value.toPrecision(6));
      if (value === null || typeof value === "boolean") return value;
      const list = Array.isArray(value);
      let entries = Object.entries(value).filter(([key, item]) => list || (item !== null && !NOISE.test(key)));
      // An advert with 41 fields is not a list with names: in a list, all the values are alike. The last
      // turn cuts it all the same, so the answer always fits.
      const alike = new Set(entries.map(([, item]) => typeof item)).size === 1;
      const isList = list || (entries.length > MAX_KEYS && (alike || turn === STEPS.length - 1));
      if (isList && outer && words.length) entries = entries.filter(([key, row]) => hasWords(row, list ? "" : key, words));
      if (!left) {
        if (!entries.length) return list ? [] : {};
        cuts.push({ section: path, total: entries.length, shown: 0 });
        return list ? `[${entries.length} filas]` : `{${entries.length} datos}`;
      }
      let shown = entries;
      if (isList) {
        const from = outer ? input.offset : undefined;
        const size = outer ? wanted : rows;
        const newest = from === undefined && list && entries.length > size && growsWithTime(entries.map(([, row]) => row));
        shown = newest ? entries.slice(-size) : entries.slice(from ?? 0, (from ?? 0) + size);
        if (shown.length < entries.length) cuts.push({ section: path, total: entries.length, shown: shown.length, ...(newest && { newest }) });
        if (list && outer && shown.some(([key], i) => key !== String(i))) numbered.push({ section: path, numbers: shown.map(([key]) => key) });
      }
      const result = shown.map(([key, item]) => [key, shorten(item, path ? `${path}.${key}` : key, left - 1, outer && !isList)] as const);
      return list ? result.map(([, item]) => item) : Object.fromEntries(result);
    };

    const value = shorten(answer, input.section ?? "", depth, true);
    view = { value, cuts, rows: numbered, ...(clipped !== undefined && { clipped }) };
    if (JSON.stringify(view.value).length <= MAX_CHARS) break;
  }
  return view;
}
