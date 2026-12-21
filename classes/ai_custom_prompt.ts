// `POST /ai/insights` con `type: "custom"`: qué texto libre se acepta y de quién.
//
// El texto libre va tal cual al proveedor de IA, que se paga. Lo usan dos clases de clientes:
//   - el SSR del sitio (where-to-change, faq, news-ai, economy-ai, blog, el respaldo de
//     `server/utils/ai.ts`), que manda prompts armados de varios KB y llega como IP interna;
//   - el navegador de un lector, desde la caja de pregunta de la portada (`components/AIInsights.vue`),
//     sin clave y sin sesión.
// El segundo existe, así que la ruta no puede exigir clave para `custom`; lo que no puede es servir
// de proxy abierto de prompts largos. Entonces el techo depende de quién pide (la clasificación de
// `classes/apikeys/middleware.ts`): IP interna o clave válida, un techo holgado; el resto (`site`,
// `anonymous` o sin clasificar), una pregunta corta.
import type { ClientKind } from "./apikeys/middleware";

/** Lo que cabe en la caja de pregunta de la portada (y su `maxlength`). */
export const PUBLIC_CUSTOM_PROMPT_MAX = 500;
/** Prompts armados por el propio sitio: titulares + cotizaciones, con margen. */
export const TRUSTED_CUSTOM_PROMPT_MAX = 50_000;

export function customPromptLimit(kind: ClientKind | undefined): number {
  return kind === "internal" || kind === "key" ? TRUSTED_CUSTOM_PROMPT_MAX : PUBLIC_CUSTOM_PROMPT_MAX;
}

/**
 * Resultado plano (la raíz compila con `strict: false`, donde una unión discriminada por `ok` no
 * se angosta): `error` presente = rechazado.
 */
export interface CustomPromptCheck {
  prompt?: string;
  error?: "type" | "length";
  max: number;
}

/** Valida `customPrompt` para `type: "custom"`. Ausente o vacío pasa (el servicio usa su pregunta por defecto). */
export function checkCustomPrompt(value: unknown, kind: ClientKind | undefined): CustomPromptCheck {
  const max = customPromptLimit(kind);
  if (value === undefined || value === null || value === "") return { max };
  if (typeof value !== "string") return { error: "type", max };
  if (value.length > max) return { error: "length", max };
  return { prompt: value, max };
}

// ─── Cuántas preguntas libres por hora ──────────────────────────────────────────────────────────
//
// El techo de largo no alcanza: cada pregunta DISTINTA es una llamada paga al modelo (el caché va
// por hash del prompt), y el lector del sitio (`site`, que se reconoce por Origin/Referer y cualquiera
// puede mandar) no tiene ningún límite de pedidos, el anónimo el general de la API (600 por minuto).
// Medido el 21/12/2026: nada frenaba a un script con `Origin: https://cambio-uruguay.com` y una
// pregunta nueva por pedido. Una persona en la caja de la portada hace unas pocas por visita.

/** Preguntas libres por IP y hora para quien no es el propio sitio ni una clave válida. */
export const PUBLIC_CUSTOM_PER_HOUR = 20;

export interface CounterLike {
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<number>;
}

export interface CustomBudget {
  allowed: boolean;
  /** Segundos hasta que se renueva la hora. */
  retryAfter: number;
}

export function customBudgetKey(ip: string, at: Date): string {
  return `ai:custom:${ip}:${Math.floor(at.getTime() / 3_600_000)}`;
}

/**
 * Cuenta una pregunta libre de `ip` y dice si entra en la hora. El sitio por IP interna y las
 * claves no pasan por acá (`customPromptLimit` ya los distingue). Sin Redis, o si Redis falla,
 * la pregunta pasa: es la misma regla de la API, que no se cae porque se cayó el contador.
 */
export async function takeCustomBudget(
  redis: CounterLike | null,
  ip: string,
  at: Date = new Date(),
  perHour: number = PUBLIC_CUSTOM_PER_HOUR
): Promise<CustomBudget> {
  const retryAfter = Math.max(1, Math.ceil((3_600_000 - (at.getTime() % 3_600_000)) / 1000));
  if (!redis) return { allowed: true, retryAfter };
  try {
    const key = customBudgetKey(ip, at);
    const count = await redis.incr(key);
    if (count === 1) await redis.expire(key, 3_700);
    return { allowed: count <= perHour, retryAfter };
  } catch {
    return { allowed: true, retryAfter };
  }
}
