// The BCU "Tasas medias de interés" table (Ley 18.212), for
// /adelanto-de-efectivo-tarjeta-de-credito — which needs the full consumer grid, not just the
// two rows classes/debt/caps.ts takes for GET /debt-relief.
//
// WHY THIS EXISTS AT ALL: the BCU republishes this table EVERY MONTH on a rolling three-month
// window (comunicado 2026/100 of 21/05 carried FEB–ABR effective 1 June; the table live on
// 2026-08-19 carries ABR–JUN effective 1 August). A hardcoded snapshot is therefore stale within
// weeks, on a page whose whole point is telling people what they will be charged.
//
// WHY IT IS SAFE WITHOUT PARSING THE PDF: Ley 18.212 defines the caps ARITHMETICALLY from the
// published averages — tope = media × 1,55 and tope de mora = media × 1,80 for capital under
// 2.000.000 UI. So whatever the source (grounded search here, like every other self-updating
// figure in this repo), a candidate table can be PROVEN internally consistent before it is
// stored: four rows that all close to four decimals are not a hallucination. `validateTable` is
// that proof, and it is a strictly stronger guard than the plausibility bands used elsewhere.
//
// Anything that fails validation is discarded and the previous good snapshot (or this baseline)
// keeps serving. Pure module — no network, no Mongo — so the guard is unit-testable.

/** Ley 18.212 multipliers over the published average, for capital under 2.000.000 UI. */
export const MARKUP_TASA = 0.55;
export const MARKUP_MORA = 0.8;

/** Tolerance when checking the arithmetic, in percentage points. */
export const ARITHMETIC_EPSILON = 0.0005;

export type Bracket = "menor10kUI" | "mayor10kUI";
/**
 * Only pesos since 2026-12-14. The grid used to carry two dollar rows that the parser never read
 * from the PDF: they were copied forward from the April–June 2026 transcription and served under
 * every later period's label. The August–October 2026 table has no consumer cell in dollars at all
 * (Montevideo Insider noticed, comparing our /bcu-rates with the PDF it cites). A row we cannot read
 * from the source is not served.
 */
export type Currency = "UYU";

/** One row of the "Familias › Consumo › sin autorización de descuento" grid. */
export interface BcuRateRow {
  bracket: Bracket;
  /** `true` = "hasta 366 días"; `false` = "367 días o más". */
  cortoPlazo: boolean;
  currency: Currency;
  /** Published average, in percent (84.47 = 84,47 %). */
  media: number;
  /** Cap on the ordinary rate, in percent. */
  tope: number;
  /** Cap on the default rate, in percent. */
  topeMora: number;
}

export interface BcuRateTable {
  /** The three-month window the BCU names, e.g. "abril–junio de 2026". */
  periodo: string;
  /** ISO date the table takes effect, e.g. "2026-08-01". */
  vigenteDesde: string;
  /** Consumo SIN autorización de descuento. */
  rows: BcuRateRow[];
  /** Consumo CON autorización de descuento (the instalment comes out of the salary). Absent in a table stored before 2026-12-24. */
  discountRows?: BcuRateRow[];
  /** The next table, already published by the BCU but not in force yet. */
  upcoming?: BcuRateTable;
  /** ISO timestamp of the last successful refresh; null when serving the pure baseline. */
  asOf: string | null;
  sources: Array<{ label: string; url: string }>;
}

export const BCU_TABLE_URL = "https://www.bcu.gub.uy/Servicios-Financieros-SSF/Tasas-Medias/tasas-medias-interes.pdf";

/**
 * The last table a person read, for when the job has none in force: August–October 2026, "vigentes a
 * partir del 1º de diciembre de 2026", from Comunicación 2026/230. The BCU overwrites the monthly PDF
 * but keeps every comunicado (bcu.gub.uy/Comunicados/seggco26230.pdf), so an old table can be re-read.
 */
export const BASELINE_TABLE: BcuRateTable = {
  periodo: "agosto–octubre de 2026",
  vigenteDesde: "2026-12-01",
  asOf: null,
  sources: [{ label: "BCU — Comunicación 2026/230", url: "https://www.bcu.gub.uy/Comunicados/seggco26230.pdf" }],
  rows: [
    { bracket: "menor10kUI", cortoPlazo: true, currency: "UYU", media: 99.71, tope: 154.5505, topeMora: 179.478 },
    { bracket: "menor10kUI", cortoPlazo: false, currency: "UYU", media: 93.69, tope: 145.2195, topeMora: 168.642 },
    { bracket: "mayor10kUI", cortoPlazo: true, currency: "UYU", media: 36.06, tope: 55.893, topeMora: 64.908 },
    { bracket: "mayor10kUI", cortoPlazo: false, currency: "UYU", media: 56.01, tope: 86.8155, topeMora: 100.818 },
  ],
  discountRows: [
    { bracket: "menor10kUI", cortoPlazo: true, currency: "UYU", media: 19.73, tope: 30.5815, topeMora: 35.514 },
    { bracket: "menor10kUI", cortoPlazo: false, currency: "UYU", media: 24.22, tope: 37.541, topeMora: 43.596 },
    { bracket: "mayor10kUI", cortoPlazo: true, currency: "UYU", media: 20.43, tope: 31.6665, topeMora: 36.774 },
    { bracket: "mayor10kUI", cortoPlazo: false, currency: "UYU", media: 23.24, tope: 36.022, topeMora: 41.832 },
  ],
};

export function baselineTable(): BcuRateTable {
  return structuredClone(BASELINE_TABLE);
}

/**
 * The table in force on `today` (YYYY-MM-DD, Uruguay). The BCU publishes each one days before it takes
 * effect, and showing it early tells people a cap that does not apply yet: a stored table whose day has not
 * come (the only one kept until 2026-12-24) gives way to the built-in one.
 */
export function inForce(table: BcuRateTable, today: string): BcuRateTable {
  if (table.upcoming && table.upcoming.vigenteDesde <= today) return table.upcoming;
  return table.vigenteDesde <= today ? table : baselineTable();
}

/** Over the average of loans paid out of the salary: 20 % by payroll, 30 % by withholding (Ley 18.212). */
const DISCOUNT_MARKUPS = [0.2, 0.3];

/** Every maximum the table sets. A lender's page that lists only these is quoting the law, not its own rates. */
export function legalCaps({ rows, discountRows = [] }: Pick<BcuRateTable, "rows" | "discountRows">): number[] {
  return [
    ...[...rows, ...discountRows].flatMap(({ tope, topeMora }) => [tope, topeMora]),
    ...discountRows.flatMap(({ media }) => DISCOUNT_MARKUPS.map((markup) => media * (1 + markup))),
  ];
}

/**
 * Plausibility bands per row key, in percent. These catch a table that is internally consistent
 * but wildly wrong (a decimal slip multiplies media, tope and mora together, so the arithmetic
 * still closes — only a band notices). Deliberately wide: the point is to reject nonsense, not to
 * second-guess the BCU.
 */
export const MEDIA_BANDS: Record<string, readonly [number, number]> = {
  "UYU|menor10kUI|corto": [40, 140],
  "UYU|menor10kUI|largo": [40, 140],
  "UYU|mayor10kUI|corto": [15, 90],
  "UYU|mayor10kUI|largo": [15, 90],
};
/** A loan paid out of the salary is a different market: a fifth of the rate without that guarantee. */
const DISCOUNT_BAND: readonly [number, number] = [8, 60];

export function rowKey(r: Pick<BcuRateRow, "currency" | "bracket" | "cortoPlazo">): string {
  return `${r.currency}|${r.bracket}|${r.cortoPlazo ? "corto" : "largo"}`;
}

export interface ValidationResult {
  ok: boolean;
  /** Human-readable reasons the candidate was rejected. Empty when `ok`. */
  problems: string[];
}

const close = (a: number, b: number) => Math.abs(a - b) <= ARITHMETIC_EPSILON;

/**
 * Prove a candidate table before storing it.
 *
 * A table passes only when it (a) covers exactly the same four row keys as the baseline, (b) has
 * finite positive numbers throughout, (c) sits inside its plausibility band, and (d) satisfies
 * Ley 18.212 arithmetic on EVERY row. (d) is the real guard: it is trivial to satisfy when the
 * numbers were actually read off the BCU table and essentially impossible otherwise.
 */
export function validateTable(candidate: unknown): ValidationResult {
  const problems: string[] = [];
  const t = candidate as Partial<BcuRateTable> | null;

  if (!t || typeof t !== "object") return { ok: false, problems: ["not an object"] };
  if (!Array.isArray(t.rows)) return { ok: false, problems: ["rows is not an array"] };

  if (typeof t.periodo !== "string" || !t.periodo.trim()) problems.push("missing periodo");
  if (typeof t.vigenteDesde !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(t.vigenteDesde)) {
    problems.push("vigenteDesde is not an ISO date");
  }

  problems.push(...rowProblems(t.rows, (key) => MEDIA_BANDS[key]!));
  if (t.discountRows) problems.push(...rowProblems(t.discountRows, () => DISCOUNT_BAND).map((problem) => `con descuento: ${problem}`));
  return { ok: problems.length === 0, problems };
}

function rowProblems(rows: readonly BcuRateRow[], bandOf: (key: string) => readonly [number, number]): string[] {
  const problems: string[] = [];
  const expected = new Set(BASELINE_TABLE.rows.map(rowKey));
  const seen = new Set<string>();

  for (const row of rows) {
    const key = rowKey(row);
    if (!expected.has(key)) {
      problems.push(`unexpected row ${key}`);
      continue;
    }
    if (seen.has(key)) {
      problems.push(`duplicate row ${key}`);
      continue;
    }
    seen.add(key);

    const nums = [row.media, row.tope, row.topeMora];
    if (!nums.every((n) => typeof n === "number" && Number.isFinite(n) && n > 0)) {
      problems.push(`${key}: non-finite or non-positive value`);
      continue;
    }

    const band = bandOf(key);
    if (row.media < band[0] || row.media > band[1]) {
      problems.push(`${key}: media ${row.media} outside band ${band[0]}–${band[1]}`);
    }
    if (!close(row.tope, row.media * (1 + MARKUP_TASA))) {
      problems.push(`${key}: tope ${row.tope} != media × 1,55 (${(row.media * (1 + MARKUP_TASA)).toFixed(4)})`);
    }
    if (!close(row.topeMora, row.media * (1 + MARKUP_MORA))) {
      problems.push(`${key}: mora ${row.topeMora} != media × 1,80 (${(row.media * (1 + MARKUP_MORA)).toFixed(4)})`);
    }
  }

  for (const key of expected) if (!seen.has(key)) problems.push(`missing row ${key}`);

  return problems;
}

/**
 * Derive the two caps from a published average, so a source that only gives the averages is
 * still usable. Rounded to 4 decimals, which is how the BCU prints them.
 */
export function capsFromMedia(media: number): { tope: number; topeMora: number } {
  const round4 = (n: number) => Math.round(n * 10000) / 10000;
  return { tope: round4(media * (1 + MARKUP_TASA)), topeMora: round4(media * (1 + MARKUP_MORA)) };
}

/** True when `table` is older than the BCU's monthly cadence would suggest. */
export function isStale(table: Pick<BcuRateTable, "vigenteDesde">, today: Date): boolean {
  const eff = new Date(`${table.vigenteDesde}T00:00:00Z`);
  if (Number.isNaN(eff.getTime())) return true;
  // The BCU publishes monthly, so anything effective more than ~40 days ago has been superseded.
  return today.getTime() - eff.getTime() > 40 * 24 * 3600 * 1000;
}
