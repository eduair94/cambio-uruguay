// Qué hay que rehacer en la corrida de cada dos horas (`currency-discounts-refresh`). Puro.
//
// Mirar si algo cambió es barato (Bankos es un pedido, Tengui dos sin cuerpo). Rehacer el cruce no:
// vuelve a leer ~680 páginas oficiales de los emisores, de a una por segundo y por sitio. Por eso se
// rehace cuando hay un motivo, y el motivo queda en el log.

const HOUR_MS = 3_600_000;

/**
 * Sin cambios, las páginas oficiales se releen igual a esta edad: un emisor puede dar de baja un
 * comercio sin que ninguna app se entere. Con la diaria de las 08:37 UTC da dos lecturas por día.
 */
export const OFFICIAL_MAX_AGE_HOURS = 11;
/** Un cambio sólo de Bankos (que el sitio ya sirve en vivo) espera esto antes de volver a cruzar. */
export const BANKOS_CROSS_MIN_AGE_HOURS = 4;
/** Las condiciones que publica cada banco: una página por banco. */
export const BENEFITS_MAX_AGE_HOURS = 11;

const ageHours = (at: Date | string | null | undefined, now: Date): number => {
  const time = at ? new Date(at).getTime() : NaN;
  return Number.isFinite(time) ? (now.getTime() - time) / HOUR_MS : Infinity;
};

export interface CrossInput {
  /** Cuándo se armó el cruce publicado, o null si no hay ninguno. */
  generatedAt: Date | string | null;
  /** ¿Tengui publicó otra versión? */
  tenguiChanged: boolean;
  /** Último cambio visto en Bankos. */
  bankosChangedAt: Date | string | null;
  now: Date;
}

/** Por qué rehacer el cruce y su contraste con los emisores, o null si lo publicado sigue vigente. */
export function crossReason({ generatedAt, tenguiChanged, bankosChangedAt, now }: CrossInput): string | null {
  const age = ageHours(generatedAt, now);
  if (age === Infinity) return "no hay ningún cruce publicado";
  if (tenguiChanged) return "Tengui publicó otra versión";
  if (age >= OFFICIAL_MAX_AGE_HOURS) return `las páginas oficiales se leyeron hace ${Math.floor(age)} h`;
  const bankosIsNewer = bankosChangedAt !== null && new Date(bankosChangedAt) > new Date(generatedAt!);
  if (bankosIsNewer && age >= BANKOS_CROSS_MIN_AGE_HOURS) return "Bankos cambió después del último cruce";
  return null;
}

/** ¿Toca releer las condiciones oficiales? Manda la fuente leída hace más tiempo. */
export function benefitsDue(checkedAt: readonly string[], now: Date): boolean {
  return !checkedAt.length || checkedAt.some((at) => ageHours(at, now) >= BENEFITS_MAX_AGE_HOURS);
}
