// Bajar las planillas del INE y decidir si la foto nueva se guarda.
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { readXlsxSheets } from "../lrm/xlsx";
import { buildSnapshot, parseBarrioTable, type BarrioTable } from "./parse";
import { INE_RENT_ZONES, type IneRentSnapshot } from "./types";

const BASE =
  "https://www5.ine.gub.uy/documents/Estad%C3%ADsticasecon%C3%B3micas/SERIES%20Y%20OTROS/IAI/Alquileres/";
const FILES = { average: "BarriosAMPromedio.xlsx", contracts: "BarriosAMCantidad.xlsx" } as const;

/** El total de contratos de un año se mueve poco de un mes al otro; menos que esto es otra planilla. */
export const MIN_SHARE_OF_PREVIOUS = 0.8;
/** El INE publica con unos dos meses de demora. Más que esto se avisa: capaz mudó los archivos. */
export const LATE_AFTER_MONTHS = 5;

async function download(file: string, dir: string): Promise<BarrioTable> {
  const response = await fetch(BASE + file, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`INE: ${file} respondió ${response.status}`);
  const path = join(dir, file);
  await writeFile(path, Buffer.from(await response.arrayBuffer()));
  const [sheet] = [...(await readXlsxSheets(path, ["Sheet 1"])).values()];
  if (!sheet) throw new Error(`INE: ${file} sin la hoja esperada`);
  return parseBarrioTable(sheet);
}

export async function fetchIneRents(now = new Date()): Promise<IneRentSnapshot> {
  const dir = await mkdtemp(join(tmpdir(), "ine-barrios-"));
  try {
    const [average, contracts] = await Promise.all([download(FILES.average, dir), download(FILES.contracts, dir)]);
    const readAt = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Montevideo" }).format(now);
    return buildSnapshot(average, contracts, readAt);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** Por qué una foto nueva NO debe reemplazar a la guardada. Vacío = se guarda. */
export function refuseReasons(candidate: IneRentSnapshot, previous: IneRentSnapshot | null): string[] {
  const reasons: string[] = [];
  const names = new Set(candidate.barrios.map((row) => row.name));
  const lost = INE_RENT_ZONES.filter((name) => !names.has(name));
  const added = [...names].filter((name) => !INE_RENT_ZONES.includes(name));
  if (lost.length || added.length) {
    reasons.push(
      `el INE cambió las zonas (faltan: ${lost.join(" | ") || "ninguna"}; nuevas: ${added.join(" | ") || "ninguna"}): ` +
        "actualizar INE_RENT_ZONES y app/utils/ineBarrioRents.ts"
    );
  }
  if (previous && candidate.period < previous.period) {
    reasons.push(`la planilla termina en ${candidate.period}, antes que la guardada (${previous.period})`);
  }
  if (previous && candidate.montevideo.contracts < previous.montevideo.contracts * MIN_SHARE_OF_PREVIOUS) {
    reasons.push(`${candidate.montevideo.contracts} contratos contra ${previous.montevideo.contracts} guardados`);
  }
  return reasons;
}

/** Meses entre el último mes publicado y hoy. */
export function monthsBehind(period: string, now: Date): number {
  const [year, month] = period.split("-").map(Number);
  return (now.getUTCFullYear() - year) * 12 + now.getUTCMonth() + 1 - month;
}
