// Une la lectura de hoy con lo guardado. La ausencia no es un cierre: Google reordena sus veinte
// resultados y una ficha puede faltar en una pasada, así que sale recién a los 45 días sin verla
// (tres lecturas quincenales).
import type { DesarmaderoEntry } from "./types";

export const DESARMADERO_TTL_DAYS = 45;
/** Lecturas quincenales; un arranque de pm2 fuera de fecha no vuelve a gastar cuota de Google. */
export const DESARMADERO_MIN_GAP_DAYS = 7;

/** Negocios que pidieron no aparecer (place id). La baja llega por /contacto y se anota acá. */
export const DESARMADERO_OPT_OUT: ReadonlySet<string> = new Set();

export const daysBetween = (from: string, to: string): number => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

export function mergeDesarmaderos(previous: readonly DesarmaderoEntry[], fresh: readonly DesarmaderoEntry[], day: string): DesarmaderoEntry[] {
  const before = new Map(previous.map(entry => [entry.placeId, entry]));
  const seen = new Set(fresh.map(entry => entry.placeId));
  return [
    ...fresh.map(entry => ({ ...entry, firstSeen: before.get(entry.placeId)?.firstSeen ?? entry.firstSeen })),
    ...previous.filter(entry => !seen.has(entry.placeId) && daysBetween(entry.lastSeen, day) <= DESARMADERO_TTL_DAYS),
  ]
    .filter(entry => !DESARMADERO_OPT_OUT.has(entry.placeId))
    .sort((a, b) => a.placeId.localeCompare(b.placeId, "en"));
}

/** Motivo para NO escribir: la lectura trajo mucho menos que lo publicado, o casi nada la primera vez. */
export function readIsThin(fresh: readonly DesarmaderoEntry[], previous: readonly DesarmaderoEntry[]): string | null {
  if (!previous.length) return fresh.length < 30 ? `la primera lectura trae sólo ${fresh.length} negocios` : null;
  return fresh.length < previous.length * 0.6 ? `la lectura trae ${fresh.length} negocios contra ${previous.length} publicados` : null;
}
