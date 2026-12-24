// Las dos planillas del INE → la foto. Todo puro: sin red ni base.
import type { SheetRow } from "../lrm/xlsx";
import type { IneRentSnapshot } from "./types";

const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
/** Filas que no son un barrio: se leen para validar la planilla y no se publican. */
const NOT_A_BARRIO = new Set(["Área rural", "Sin ubicar en barrios"]);
const TOTAL = "Total general";

const columnIndex = (letters: string): number =>
  [...letters].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0);

export interface BarrioTable {
  /** "2026-10" → letra de columna. */
  periods: Map<string, string>;
  rows: Map<string, Record<string, string>>;
}

/** Año en la primera fila (sólo sobre la primera columna de cada año) y mes en la segunda. */
export function parseBarrioTable(sheet: readonly SheetRow[]): BarrioTable {
  const [years, months, ...body] = sheet;
  if (!years || !months) throw new Error("INE: planilla sin encabezado");
  const yearColumns = Object.entries(years.cells)
    .filter(([, value]) => /^20\d\d$/.test(value.trim()))
    .map(([column, value]) => ({ at: columnIndex(column), year: value.trim() }))
    .sort((a, b) => a.at - b.at);
  const periods = new Map<string, string>();
  for (const [column, value] of Object.entries(months.cells)) {
    const month = MONTHS.indexOf(value.trim().toLowerCase().replace("setiembre", "septiembre"));
    if (month < 0) continue;
    const year = yearColumns.filter((entry) => entry.at <= columnIndex(column)).pop()?.year;
    if (!year) throw new Error(`INE: el mes ${value} no tiene año`);
    periods.set(`${year}-${String(month + 1).padStart(2, "0")}`, column);
  }
  const rows = new Map<string, Record<string, string>>();
  for (const row of body) if (row.cells.A) rows.set(row.cells.A.trim(), row.cells);
  return { periods, rows };
}

function cell(table: BarrioTable, name: string, period: string): number {
  const column = table.periods.get(period);
  const value = Number(column ? table.rows.get(name)?.[column] : NaN);
  if (!Number.isFinite(value) || value <= 0) throw new Error(`INE: falta ${name} en ${period}`);
  return Math.round(value);
}

export function buildSnapshot(average: BarrioTable, contracts: BarrioTable, readAt: string): IneRentSnapshot {
  const period = [...average.periods.keys()].sort().pop();
  if (!period || [...contracts.periods.keys()].sort().pop() !== period)
    throw new Error("INE: las dos planillas no terminan en el mismo mes");
  const previousPeriod = `${Number(period.slice(0, 4)) - 1}${period.slice(4)}`;
  const read = (name: string) => ({
    average: cell(average, name, period),
    contracts: cell(contracts, name, period),
    previousAverage: cell(average, name, previousPeriod),
  });
  const names = [...average.rows.keys()].filter((name) => name !== TOTAL);
  const total = read(TOTAL);
  // La planilla tiene que cerrar: las filas suman el total y ningún promedio se sale de escala.
  const sum = names.reduce((acc, name) => acc + read(name).contracts, 0);
  if (sum !== total.contracts) throw new Error(`INE: las filas suman ${sum} y el total dice ${total.contracts}`);
  for (const name of names) {
    const ratio = read(name).average / total.average;
    if (ratio < 0.4 || ratio > 2.5) throw new Error(`INE: ${name} fuera de escala`);
  }
  const barrios = names.filter((name) => !NOT_A_BARRIO.has(name)).map((name) => ({ name, ...read(name) }));
  if (barrios.length < 60) throw new Error(`INE: sólo ${barrios.length} barrios`);
  return { period, previousPeriod, readAt, montevideo: total, barrios };
}
