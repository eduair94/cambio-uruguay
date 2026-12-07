// Las estadísticas de GET /evolution/:origin/:code, de UNA sola serie.
//
// Una casa puede publicar más de un precio para la misma moneda (BROU: pizarra y eBROU), y la
// consulta trae los dos intercalados, sin orden entre sí dentro del día. Hasta el 3/12/2026 el
// bloque `statistics` se calculaba sobre esa mezcla: `change` restaba la primera fila del período,
// que era el eBROU de junio, contra la última, que era la pizarra de hoy, y decía 2,68 % cuando la
// pizarra había subido 1,44 %. El mínimo, el máximo y el promedio mezclaban los dos precios.
//
// PURO (sin Mongo): lo usan `cambioInfo.get_currency_evolution` y el texto que lee la IA.

export interface EvolutionPoint {
  buy: number;
  sell: number;
  type?: string | null;
}

export interface SideStatistics {
  min: number;
  max: number;
  avg: number;
  current: number;
  change: number;
}

const typeOf = (row: { type?: string | null }): string => String(row.type ?? "").trim().toUpperCase();

/** Misma preferencia que `selectTypeRows` del sitio (app/utils/rateAnswer.ts): el precio de mostrador
 *  primero, después BILLETE y después el resto. */
const typeRank = (type: string): number => (type === "" ? 0 : type === "BILLETE" ? 1 : 2);

/** El tipo del que hablan las estadísticas cuando el pedido no nombra uno. */
export function preferredType(rows: readonly { type?: string | null }[]): string {
  const present = [...new Set(rows.map(typeOf))];
  return present.sort((a, b) => typeRank(a) - typeRank(b))[0] ?? "";
}

/** Las filas de un solo tipo, en el orden en que llegan. */
export function rowsOfType<T extends { type?: string | null }>(rows: readonly T[], type: string): T[] {
  const wanted = type.trim().toUpperCase();
  return rows.filter((row) => typeOf(row) === wanted);
}

function sideStatistics(values: number[]): SideStatistics | null {
  const rates = values.filter((rate) => rate > 0);
  if (!rates.length) return null;
  const first = rates[0];
  const last = rates[rates.length - 1];
  return {
    min: Math.min(...rates),
    max: Math.max(...rates),
    avg: rates.reduce((sum, rate) => sum + rate, 0) / rates.length,
    current: last,
    change: ((last - first) / first) * 100,
  };
}

/** `rows` viene ordenada por fecha ascendente. `type` dice de qué serie son las cifras. */
export function evolutionStatistics(rows: readonly EvolutionPoint[]): {
  type: string;
  totalDataPoints: number;
  buy: SideStatistics | null;
  sell: SideStatistics | null;
} {
  const type = preferredType(rows);
  const series = rowsOfType(rows, type);
  return {
    type,
    totalDataPoints: series.length,
    buy: sideStatistics(series.map((row) => row.buy)),
    sell: sideStatistics(series.map((row) => row.sell)),
  };
}
