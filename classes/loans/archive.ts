// Lo que cobraban antes del 24/12/2026, cuando empezó la lectura semanal comprobada: las copias que Internet
// Archive guardó de las mismas páginas. Cada cifra se leyó en la copia que se cita, y el enlace abre esa copia.
import archived from "./archivedRates.json";
import type { HistoryEntry } from "./store";

export function withArchive(history: Record<string, HistoryEntry[]>, archive: Record<string, HistoryEntry[]> = archived): Record<string, HistoryEntry[]> {
  const ids = new Set([...Object.keys(archive), ...Object.keys(history)]);
  return Object.fromEntries([...ids].map(id => [id, [...(archive[id] ?? []), ...(history[id] ?? [])]]));
}
