// The usury caps month by month, for /historial-tasas-prestamos-uruguay.
//
// The BCU overwrites its PDF every month, so what is not kept is lost. editions.json holds the averages of
// the ones already read: 2026 from each comunicado and the earlier ones from the Internet Archive copies of
// the same PDF, which are images and were transcribed by hand. Every average was checked against the cap
// printed in its own document (average × 1.55). From 2027 on, currency-bcu-rates adds each month.
import editions from "./editions.json";
import { capsFromMedia, type BcuRateRow, type BcuRateTable } from "./table";

export interface CapEdition {
  vigenteDesde: string;
  periodo: string;
  rows: BcuRateRow[];
  discountRows: BcuRateRow[];
  source: { label: string; url: string };
}

/** How editions.json orders the four averages of a row. */
const COLUMNS = [true, false].flatMap(cortoPlazo => (["menor10kUI", "mayor10kUI"] as const).map(bracket => ({ bracket, cortoPlazo })));

const rowsOf = (averages: readonly number[]): BcuRateRow[] =>
  COLUMNS.map((column, i) => ({ ...column, currency: "UYU", media: averages[i]!, ...capsFromMedia(averages[i]!) }));

const READ: CapEdition[] = editions.map(({ vigenteDesde, periodo, rows, discountRows, url }) => ({
  vigenteDesde,
  periodo,
  rows: rowsOf(rows),
  discountRows: rowsOf(discountRows),
  source: { label: `BCU, tasas medias de ${periodo}`, url },
}));

/** A table stored before the payroll columns were read is not a whole edition. */
export function editionOf({ vigenteDesde, periodo, rows, discountRows, sources }: BcuRateTable): CapEdition | null {
  return discountRows?.length ? { vigenteDesde, periodo, rows, discountRows, source: sources[0]! } : null;
}

/** Every known edition, oldest first. The versioned one wins: its link still opens that month's document. */
export function mergeEditions(stored: readonly CapEdition[]): CapEdition[] {
  const byDay = new Map([...stored, ...READ].map(edition => [edition.vigenteDesde, edition]));
  return [...byDay.values()].sort((a, b) => a.vigenteDesde.localeCompare(b.vigenteDesde));
}
