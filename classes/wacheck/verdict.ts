// ¿Tiene WhatsApp este teléfono de contacto? Lo puro del barrido: qué número se consulta, cómo se
// lee la respuesta del checker y a quién le toca. El job (sync_wa_check.ts) y el store hacen la red
// y la base. Ver docs/app/CONTACTOS_WHATSAPP.md.

/** Celular o fijo uruguayo en la forma que guardan los dos jobs de contactos (`+598…`). */
const UY_PHONE = /^\+598(?:9[1-9]\d{6}|[24]\d{7})$/;

/** `+59899123456` → `59899123456`, el formato del checker. El 0800 y lo raro no se consultan. */
export function checkerNumber(phone: string): string | null {
  const value = String(phone || "").trim();
  return UY_PHONE.test(value) ? value.slice(1) : null;
}

export type WaStatus = "yes" | "no";

/** Lo que el checker devuelve por número en `POST /bulk_check` (un array en el orden pedido). */
export interface CheckerEntry {
  number?: string;
  success?: boolean;
  hasWhatsapp?: boolean;
  type?: string;
  error?: string;
  /** El número salió de la base del checker, con su veredicto guardado. */
  db?: boolean;
  /** El lote falló y una sesión de WhatsApp lo volvió a mirar uno por uno: eso también es veredicto. */
  rechecked?: boolean;
}

export interface Verdict {
  status: WaStatus | null;
  type: string | null;
  error: string | null;
}

/**
 * `success:false` NO quiere decir "no tiene": la API lo pone también cuando el número sí tiene
 * WhatsApp pero el veredicto vino de la re-verificación por sesión (`rechecked`) o de su base
 * (`db`). El veredicto vale si cualquiera de los tres está; si no, la consulta falló
 * (`unverified`, `NUMBER_UNAVAILABLE`, sin instancia) y el número queda para otra corrida.
 * Mismo criterio que `bulkCheckFailureStatus` del checker (base-repo/api/services/BulkCheckService.ts).
 */
export function readVerdict(entry: CheckerEntry | null | undefined): Verdict {
  if (!entry || typeof entry !== "object") return { status: null, type: null, error: "sin respuesta" };
  const type = typeof entry.type === "string" && entry.type ? entry.type : null;
  const settled = entry.success === true || entry.rechecked === true || entry.db === true;
  if (!settled) {
    const error = typeof entry.error === "string" && entry.error ? entry.error.slice(0, 160) : "sin veredicto";
    return { status: null, type, error };
  }
  return { status: entry.hasWhatsapp === true ? "yes" : "no", type, error: null };
}

/** Lo que se guarda por número en `phonewachecks`. */
export interface WaCheckRecord {
  phone: string;
  /** Último veredicto firme. Una consulta fallida NUNCA lo borra. */
  status: WaStatus | null;
  type: string | null;
  /** Cuándo se obtuvo `status`. */
  checkedAt: string | null;
  /** Último intento, haya dado veredicto o no. */
  attemptAt: string | null;
  /** Intentos seguidos sin veredicto (para espaciar los reintentos). */
  failures: number;
  lastError: string | null;
}

const DAY = 86_400_000;
const HOUR = 3_600_000;

/** Un número con WhatsApp rara vez lo pierde; uno sin WhatsApp puede activarlo. */
export const RECHECK_YES_DAYS = 60;
export const RECHECK_NO_DAYS = 30;
/** Reintento de una consulta fallida: 1 h, 6 h, 24 h y después cada 3 días. */
const RETRY_HOURS = [1, 6, 24, 72];

/** Cuándo vuelve a tocarle a un número ya consultado; `0` = nunca se consultó. */
export function dueAt(record: WaCheckRecord | null | undefined): number {
  if (!record) return 0;
  const attempt = record.attemptAt ? Date.parse(record.attemptAt) : NaN;
  const checked = record.checkedAt ? Date.parse(record.checkedAt) : NaN;
  const lastFailed = record.failures > 0 && Number.isFinite(attempt);
  // Sólo se intenta un número vencido, así que tras una falla manda el reintento espaciado aunque
  // haya un veredicto viejo guardado (que sigue mostrándose hasta que llegue uno nuevo).
  if (lastFailed) return attempt + RETRY_HOURS[Math.min(record.failures, RETRY_HOURS.length) - 1]! * HOUR;
  if (!record.status || !Number.isFinite(checked)) return Number.isFinite(attempt) ? attempt : 0;
  return checked + (record.status === "yes" ? RECHECK_YES_DAYS : RECHECK_NO_DAYS) * DAY;
}

/**
 * Qué números se consultan en esta corrida: primero los que nunca se miraron (los contactos
 * nuevos son los que la mesa muestra arriba), después los vencidos, del más viejo al más nuevo.
 */
export function pickDue(
  phones: readonly string[],
  records: ReadonlyMap<string, WaCheckRecord>,
  now: number,
  limit: number
): string[] {
  const due: Array<{ phone: string; at: number }> = [];
  for (const phone of new Set(phones)) {
    if (!checkerNumber(phone)) continue;
    const at = dueAt(records.get(phone));
    if (at <= now) due.push({ phone, at });
  }
  due.sort((a, b) => a.at - b.at || a.phone.localeCompare(b.phone));
  return due.slice(0, Math.max(0, limit)).map(row => row.phone);
}

/** El registro nuevo a partir del anterior y lo que contestó el checker. */
export function nextRecord(
  phone: string,
  previous: WaCheckRecord | null | undefined,
  verdict: Verdict,
  nowIso: string
): WaCheckRecord {
  if (verdict.status) {
    return {
      phone,
      status: verdict.status,
      type: verdict.type ?? previous?.type ?? null,
      checkedAt: nowIso,
      attemptAt: nowIso,
      failures: 0,
      lastError: null,
    };
  }
  return {
    phone,
    status: previous?.status ?? null,
    type: previous?.type ?? verdict.type ?? null,
    checkedAt: previous?.checkedAt ?? null,
    attemptAt: nowIso,
    failures: (previous?.failures ?? 0) + 1,
    lastError: verdict.error,
  };
}
