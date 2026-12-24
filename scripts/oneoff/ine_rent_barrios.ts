// Lo que se FIRMA por barrio de Montevideo, según el INE → app/utils/ineBarrioRentsData.json.
//
//   npm run ine_rent_barrios            escribe la foto
//   npm run ine_rent_barrios -- --dry   sólo la muestra
//
// El INE agrega un mes por vez, sin fecha fija (el 23/12/2026 el último era octubre). Un promedio
// de doce meses se mueve poco de un mes al otro, así que la foto se versiona con
// su período a la vista en vez de sumar un job diario.
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readXlsxSheets, type SheetRow } from "../../classes/lrm/xlsx";

const BASE =
  "https://www5.ine.gub.uy/documents/Estad%C3%ADsticasecon%C3%B3micas/SERIES%20Y%20OTROS/IAI/Alquileres/";
const FILES = { average: "BarriosAMPromedio.xlsx", contracts: "BarriosAMCantidad.xlsx" } as const;
const OUT = join(__dirname, "..", "..", "app", "utils", "ineBarrioRentsData.json");

const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
/** Filas que no son un barrio: se leen para validar la planilla y no se publican. */
const NOT_A_BARRIO = new Set(["Área rural", "Sin ubicar en barrios"]);
const TOTAL = "Total general";

const columnIndex = (letters: string): number =>
  [...letters].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0);

interface Table {
  /** "2026-10" → letra de columna. */
  periods: Map<string, string>;
  rows: Map<string, Record<string, string>>;
}

/** Año en la primera fila (sólo sobre la primera columna de cada año) y mes en la segunda. */
export function parseBarrioTable(sheet: readonly SheetRow[]): Table {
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

async function download(file: string, dir: string): Promise<Table> {
  const response = await fetch(BASE + file, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`INE: ${file} respondió ${response.status}`);
  const path = join(dir, file);
  await writeFile(path, Buffer.from(await response.arrayBuffer()));
  const [sheet] = [...(await readXlsxSheets(path, ["Sheet 1"])).values()];
  if (!sheet) throw new Error(`INE: ${file} sin la hoja esperada`);
  return parseBarrioTable(sheet);
}

function cell(table: Table, name: string, period: string): number {
  const column = table.periods.get(period);
  const value = Number(column ? table.rows.get(name)?.[column] : NaN);
  if (!Number.isFinite(value) || value <= 0) throw new Error(`INE: falta ${name} en ${period}`);
  return Math.round(value);
}

export function buildSnapshot(average: Table, contracts: Table, readAt: string) {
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

async function main(): Promise<void> {
  const dir = await mkdtemp(join(tmpdir(), "ine-barrios-"));
  try {
    const [average, contracts] = await Promise.all([download(FILES.average, dir), download(FILES.contracts, dir)]);
    const readAt = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Montevideo" }).format(new Date());
    const snapshot = buildSnapshot(average, contracts, readAt);
    console.log(snapshot.period, snapshot.montevideo, `${snapshot.barrios.length} barrios`);
    if (process.argv.includes("--dry")) return;
    await writeFile(OUT, `${JSON.stringify(snapshot, null, 2)}\n`);
    console.log("escrito", OUT);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

if (require.main === module)
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
