// The usury caps of GET /debt-relief, read from the BCU's own table (classes/bcurates).
//
// Until 2026-12-24 a monthly web search with AI filled them: the caps of one quarter ended up next to the
// averages of another, and one of the sources it cited was a pull request of this repository.
import { BASELINE_TABLE, type BcuRateRow, type BcuRateTable } from "../bcurates/table";

export interface UsuryCap {
  segmento: string;
  tasaMedia: number;
  topeTasa: number;
  topeMora: number;
}

export interface DebtRelief {
  /** Index 0 = con autorización de descuento, 1 = sin. */
  usuryCaps: UsuryCap[];
  /** What these two rows do not cover. */
  nota: string;
  /** The quarter the averages come from, as the BCU names it. */
  periodo: string;
  vigenteDesde: string;
  asOf: string | null;
  /** What came from the live table; empty when only the built-in reading is left. */
  updated: string[];
  sources: Array<{ label: string; url: string }>;
}

/** Two products with their own section in the BCU table, below the column these caps are read from. */
const NOTE =
  "El crédito de nómina y el crédito con retención de haberes tienen un tope más bajo: 20 % y 30 % por encima de la tasa media con autorización de descuento.";

const shortSmall = (rows: readonly BcuRateRow[]): BcuRateRow => rows.find(({ bracket, cortoPlazo }) => bracket === "menor10kUI" && cortoPlazo)!;

const capOf = (segmento: string, { media, tope, topeMora }: BcuRateRow): UsuryCap => ({ segmento, tasaMedia: media, topeTasa: tope, topeMora });

/** A table stored before the payroll columns were read has only half of this: the built-in one is whole. */
export function debtReliefOf(stored: BcuRateTable | null): DebtRelief {
  const table = stored?.discountRows?.length ? stored : BASELINE_TABLE;
  return {
    usuryCaps: [
      capOf("Consumo con autorización de descuento, < 10.000 UI", shortSmall(table.discountRows!)),
      capOf("Consumo sin autorización de descuento, < 10.000 UI", shortSmall(table.rows)),
    ],
    nota: NOTE,
    periodo: table.periodo,
    vigenteDesde: table.vigenteDesde,
    asOf: table.asOf,
    updated: table.asOf ? ["topeConDescuento", "moraConDescuento", "topeSinDescuento", "moraSinDescuento"] : [],
    sources: table.sources,
  };
}
