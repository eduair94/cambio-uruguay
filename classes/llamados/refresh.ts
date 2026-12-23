// Una corrida de `currency-llamados`: la lista, el detalle de cada llamado que no es docente y la lectura
// de los que son nuevos o cambiaron. No conoce la base: recibe lo guardado y avisa por `onCall` cada
// llamado listo, para que lo ya pagado quede guardado en el momento.
import { callText, readingHash, type ReadCall } from "./reading";
import type { CallSource } from "./source";
import type { CallReadingRecord, PublicCall } from "./types";

/** Una lista que cae más que esto de una corrida a la otra es un problema de lectura, no de cierres. */
const MIN_LIST_SHARE = 0.4;
/** Si falla más que esto de los detalles, el portal está caído o cambió. */
const MAX_FAILED_SHARE = 0.3;
/** Lecturas nuevas por corrida: hoy entran menos de diez llamados por día. */
export const MAX_READINGS = 150;

export interface RefreshDeps {
  day: string;
  source: CallSource;
  previous: readonly PublicCall[];
  read: ReadCall;
  onCall: (call: PublicCall) => Promise<void>;
  maxReadings?: number;
}

export interface RefreshResult {
  /** Los que siguen en la lista, se hayan podido leer hoy o no. */
  callIds: string[];
  teaching: number;
  readings: number;
  /** Publicados sin lectura vigente: quedan para la próxima. */
  pending: string[];
  failed: string[];
}

export async function refreshCalls(deps: RefreshDeps): Promise<RefreshResult> {
  const maxReadings = deps.maxReadings ?? MAX_READINGS;
  const stored = new Map(deps.previous.map(call => [call.callId, call]));

  const list = await deps.source.readList();
  const callIds = list.filter(call => !call.teaching).map(call => call.callId);
  const before = deps.previous.filter(call => call.listed && call.closesOn >= deps.day).length;
  if (!callIds.length || callIds.length < before * MIN_LIST_SHARE) {
    throw new Error(`la lista trajo ${callIds.length} llamados y había ${before} abiertos: no se toca nada`);
  }
  const result: RefreshResult = {
    callIds,
    teaching: list.length - callIds.length,
    readings: 0,
    pending: [],
    failed: [],
  };

  for (const callId of callIds) {
    let sheet;
    try {
      sheet = await deps.source.readSheet(callId);
    } catch (error) {
      console.warn(`[llamados] ${callId}: ${(error as Error).message}`);
      result.failed.push(callId);
      continue;
    }
    const current = stored.get(callId)?.reading;
    let reading: CallReadingRecord | null = current?.hash === readingHash(callText(sheet)) ? current : null;
    if (!reading && result.readings < maxReadings) {
      result.readings++;
      reading = await deps.read(sheet, deps.day);
    }
    // Con el texto cambiado, la lectura vieja puede citar algo que ya no dice: mejor ninguna.
    if (!reading) result.pending.push(callId);
    await deps.onCall({ ...sheet, listed: true, reading });
  }

  if (result.failed.length > callIds.length * MAX_FAILED_SHARE) {
    throw new Error(`fallaron ${result.failed.length} de ${callIds.length} detalles`);
  }
  return result;
}
