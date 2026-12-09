// Cliente del WhatsApp Checker (`POST /bulk_check` y `GET /number/{n}`). La clave vive en el `.env` del servidor
// (`WHATSAPP_CHECKER_KEY`), nunca en el repo ni en un log: un error se vuelve texto sólo con el
// código HTTP y el mensaje del cuerpo, jamás con las cabeceras del pedido.
import type { CheckerEntry } from "./verdict";

export const DEFAULT_CHECKER_URL = "https://whatsapp-proxy.checkleaked.cc";
/** El checker acepta 1.000 por pedido; 250 deja cada pedido corto y una falla cuesta poco. */
export const BATCH_SIZE = 250;

export interface CheckerConfig {
  url: string;
  key: string;
}

export function checkerConfig(env: NodeJS.ProcessEnv = process.env): CheckerConfig | null {
  const key = String(env.WHATSAPP_CHECKER_KEY || "").trim();
  if (!key) return null;
  const url = String(env.WHATSAPP_CHECKER_URL || DEFAULT_CHECKER_URL).trim().replace(/\/+$/, "");
  return { url, key };
}

const sleep = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

export class CheckerError extends Error {
  constructor(message: string, readonly status: number | null, readonly retryable: boolean) {
    super(message);
  }
}

type Fetch = typeof fetch;

/**
 * Un pedido al checker, ya leído como JSON. 429/5xx/red = reintentable; 401/403 = la clave no sirve
 * y no tiene sentido seguir; 400 = el pedido está mal y repetirlo no lo arregla. `okStatuses` deja
 * pasar como respuesta un código que no es 2xx (el 404 de «ese número no está en WhatsApp»).
 */
async function requestJson(
  config: CheckerConfig,
  path: string,
  init: { method: "GET" | "POST"; body?: unknown; timeoutMs: number; okStatuses?: readonly number[] },
  fetchImpl: Fetch
): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), init.timeoutMs);
  try {
    const response = await fetchImpl(`${config.url}${path}`, {
      method: init.method,
      headers: { "content-type": "application/json", "x-rapidapi-key": config.key },
      ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
      signal: controller.signal,
    });
    const text = await response.text();
    if (!response.ok && !init.okStatuses?.includes(response.status)) {
      let detail = "";
      try {
        const body = JSON.parse(text) as { error?: unknown; message?: unknown; code?: unknown };
        detail = String(body.code || body.error || body.message || "").slice(0, 120);
      } catch {
        detail = "";
      }
      const fatal = response.status === 401 || response.status === 403;
      throw new CheckerError(`HTTP ${response.status}${detail ? ` ${detail}` : ""}`, response.status, !fatal && response.status !== 400);
    }
    try {
      return JSON.parse(text) as unknown;
    } catch {
      throw new CheckerError("respuesta que no es JSON", response.status, true);
    }
  } catch (error) {
    if (error instanceof CheckerError) throw error;
    const message = error instanceof Error ? error.message : String(error);
    throw new CheckerError(`red: ${message.slice(0, 120)}`, null, true);
  } finally {
    clearTimeout(timer);
  }
}

async function postOnce(config: CheckerConfig, numbers: readonly string[], fetchImpl: Fetch): Promise<CheckerEntry[]> {
  const body = await requestJson(config, "/bulk_check?noBanStatus=1", { method: "POST", body: { numbers }, timeoutMs: 180_000 }, fetchImpl);
  if (!Array.isArray(body)) throw new CheckerError("respuesta sin array", 200, true);
  return body as CheckerEntry[];
}

/**
 * El perfil de UN número (`GET /number/{n}`): nombre, «info», foto y, si es empresa, su perfil
 * comercial. El 404 es una respuesta (el número ya no está en WhatsApp), no una falla. Devuelve el
 * cuerpo crudo: lo que se guarda lo decide `pickProfile`, campo por campo.
 */
export async function fetchProfile(
  config: CheckerConfig,
  number: string,
  options: { fetchImpl?: Fetch; attempts?: number; backoffMs?: number } = {}
): Promise<unknown> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const attempts = options.attempts ?? 3;
  const backoff = options.backoffMs ?? 3_000;
  let lastError: CheckerError | null = null;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      return await requestJson(config, `/number/${encodeURIComponent(number)}`, { method: "GET", timeoutMs: 90_000, okStatuses: [404] }, fetchImpl);
    } catch (error) {
      lastError = error as CheckerError;
      if (!lastError.retryable) throw lastError;
      if (attempt < attempts - 1) await sleep(backoff * 2 ** attempt);
    }
  }
  throw lastError ?? new CheckerError("falla", null, true);
}

/**
 * Un lote con reintentos (espera creciente) y, si sigue fallando, partido a la mitad: un número que
 * traba al checker no tiene que llevarse a los otros 249. Devuelve un mapa número → entrada; lo que
 * no se pudo consultar no aparece y el job lo cuenta como "sin veredicto".
 */
export async function checkBatch(
  config: CheckerConfig,
  numbers: readonly string[],
  options: { fetchImpl?: Fetch; attempts?: number; backoffMs?: number; depth?: number } = {}
): Promise<Map<string, CheckerEntry>> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const attempts = options.attempts ?? 4;
  const backoff = options.backoffMs ?? 2_000;
  const out = new Map<string, CheckerEntry>();
  if (!numbers.length) return out;

  let lastError: CheckerError | null = null;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const entries = await postOnce(config, numbers, fetchImpl);
      entries.forEach((entry, index) => {
        // El array viene en el orden pedido; el `number` del checker es el mismo que mandamos.
        const number = typeof entry?.number === "string" && entry.number ? entry.number.replace(/\D/g, "") : numbers[index];
        if (number) out.set(number, entry);
      });
      return out;
    } catch (error) {
      lastError = error as CheckerError;
      if (!lastError.retryable) throw lastError;
      if (attempt < attempts - 1) await sleep(backoff * 2 ** attempt);
    }
  }
  // Tres cortes como mucho (250 → 125 → 63 → 32): con el checker caído, partir hasta números
  // sueltos serían cientos de pedidos para no aprender nada nuevo.
  const depth = options.depth ?? 0;
  if (numbers.length > 1 && depth < 3) {
    const middle = Math.ceil(numbers.length / 2);
    const next = { ...options, attempts: 2, depth: depth + 1 };
    const left = await checkBatch(config, numbers.slice(0, middle), next);
    const right = await checkBatch(config, numbers.slice(middle), next);
    return new Map([...left, ...right]);
  }
  console.warn(`[contactos-whatsapp] ${numbers.length} números sin consultar: ${lastError?.message ?? "falla"}`);
  return out;
}
