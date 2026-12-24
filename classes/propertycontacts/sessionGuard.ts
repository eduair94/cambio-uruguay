// Decide cuándo una corrida de InfoCasas tiene que parar, y por qué motivo.
//
// El 2026-12-23 la caja estuvo sin red un rato: 66 fichas no cargaron, la siguiente quedó con la
// cabecera vacía, y la corrida lo leyó como «sesión caída» (CAMBIO-URUGUAY-BACKEND-38). El 12-16 fue
// una hidratación colgada: el HTML del servidor SIEMPRE dice «Ingresar», así que una sola ficha que no
// hidrata tampoco prueba nada. Una sesión caída de verdad contesta «Ingresar» en todas.
import { lastGoodIsRecent } from "../resilience";

/** "unknown": la cabecera nunca apareció, o sea que la página no cargó. No dice nada de la sesión. */
export type IcSessionState = "in" | "out" | "unknown";

export function sessionStateFromHeader(header: string): IcSessionState {
  const text = header.trim();
  if (!text) return "unknown";
  if (/notificaciones/i.test(text)) return "in";
  return /ingresar/i.test(text) ? "out" : "in";
}

/** Fichas seguidas que tienen que decir «Ingresar», cada una con su recarga, para dar por caída la sesión. */
export const SESSION_OUT_CONFIRMATIONS = 3;
/** Fichas seguidas que no cargan para dejar de insistir: es el sitio o la red, no los avisos. */
export const LOAD_FAILURES_TO_STOP = 8;
/** Un corte de menos de esto se arregla solo en la corrida siguiente (es horaria). */
export const OUTAGE_ALERT_MS = 6 * 3_600_000;

export type IcStop = "session" | "unreachable";

export function createIcRunGuard() {
  let out = 0;
  let failed = 0;
  return {
    /** Una ficha que cargó: con sesión, o diciendo «Ingresar» también después de recargarla. */
    loaded(state: "in" | "out"): IcStop | null {
      failed = 0;
      out = state === "out" ? out + 1 : 0;
      return out >= SESSION_OUT_CONFIRMATIONS ? "session" : null;
    },
    /** Una ficha que no cargó. No toca la cuenta de «Ingresar»: no aportó evidencia. */
    failed(): IcStop | null {
      failed += 1;
      return failed >= LOAD_FAILURES_TO_STOP ? "unreachable" : null;
    },
  };
}

/** La sesión caída se avisa siempre (la arregla una persona); un corte, recién si dura. */
export function stopIsFailure(stop: IcStop | null, failingSince: string | null, now: Date = new Date()): boolean {
  if (stop === "session") return true;
  return stop === "unreachable" && !lastGoodIsRecent(failingSince, OUTAGE_ALERT_MS, now);
}
