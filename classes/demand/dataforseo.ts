// El SERP uruguayo por DataForSEO, el proveedor PAGO de la etapa cara de la cola de demanda.
//
// POR QUÉ. El servidor de búsqueda propio (`google_search_server`, :5112) dejó de devolver
// resultados: en la corrida del 13/12/2026, 23 de las 25 sondas fallaron y la cola quedó casi
// entera "sin clasificar". El dueño autorizó el 20/12/2026 que este job gaste del saldo prepago
// de DataForSEO (USD 0,002 por consulta: 25 por semana son centavos por mes).
//
// INERTE SIN CREDENCIAL. La credencial es el valor de la cabecera Basic (base64 de
// `login:password`) y nunca vive en el repo: `DATAFORSEO_AUTH` en el entorno o el archivo
// gitignored `dataforseo_auth`, que el deploy del backend escribe (0600) desde el secreto del
// mismo nombre. Sin ella, `probeSerp` sigue usando el servidor propio como antes.
//
// TRES RAREZAS MEDIDAS (20/12/2026) que este lector resuelve:
//  - `url` y `domain` de los orgánicos llegan como un envoltorio `google.com/goto?url=…`: el host
//    real sale de la miga (`breadcrumb`) y, si no, del nombre del sitio ("Facebook · BPS").
//  - una de cada diez respuestas llega con la lista de tareas vacía o con un 40104 pasajero: se
//    reintenta UNA vez (una tarea vacía no se cobra).
//  - la caja de respuesta no es un campo aparte sino un ítem más de la lista, por tipo.
import axios from "axios";
import fs from "fs";
import path from "path";
import { assessSerp, type SerpAssessment, type SerpFailure } from "./classify";
import { failureOf } from "./serpFailure";

const ENDPOINT = "https://api.dataforseo.com/v3/serp/google/organic/live/advanced";
const AUTH_FILE_NAME = "dataforseo_auth";
/** Uruguay en los catálogos de ubicación de DataForSEO (2000 + código ISO numérico). */
const LOCATION_UY = 2858;
/** Precio de lista de una consulta en vivo, para estimar si la respuesta no trae el costo. */
export const PAID_SERP_UNIT_USD = 0.002;
/** Tope duro de consultas pagas por corrida, diga lo que diga `--serp-budget`. */
export const PAID_SERP_MAX_PER_RUN = 40;
/** La cola es semanal: una corrida extra (pm2 recreó el job) no vuelve a pagar. */
export const PAID_SERP_MIN_DAYS_BETWEEN_RUNS = 5;

/** Ítems con los que Google contesta en su propia pantalla. */
const ANSWER_BOX_TYPES = new Set(["featured_snippet", "answer_box", "currency_box", "math_solver"]);

/** Redes cuyo resultado se titula "Red · cuenta" y cuya miga no trae dominio. */
const SITE_NAME_HOSTS: Record<string, string> = {
  facebook: "facebook.com",
  instagram: "instagram.com",
  youtube: "youtube.com",
  tiktok: "tiktok.com",
  reddit: "reddit.com",
  x: "x.com",
  twitter: "x.com",
  linkedin: "linkedin.com",
};

export type PaidSerpProbe =
  | { status: "classified"; assessment: SerpAssessment; costUsd: number }
  | (SerpFailure & { costUsd?: number });

/** La credencial (valor de la cabecera Basic), o null: sin ella el proveedor pago no existe. */
export function dataForSeoAuth(): string | null {
  const fromEnv = (process.env.DATAFORSEO_AUTH || "").trim();
  if (fromEnv) return fromEnv;
  try {
    const fromFile = fs.readFileSync(path.join(process.cwd(), AUTH_FILE_NAME), "utf8").trim();
    return fromFile || null;
  } catch {
    return null;
  }
}

export function paidSerpConfigured(): boolean {
  return dataForSeoAuth() !== null;
}

function hostOf(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match = value.trim().toLowerCase().match(/^(?:https?:\/\/)?((?:[a-z0-9-]+\.)+[a-z]{2,})(?:[/:\s›]|$)/);
  return match ? match[1].replace(/^www\./, "") : null;
}

/** El host real de un resultado orgánico: miga, dominio (si no es el envoltorio) o nombre del sitio. */
export function resultHost(item: any): string | null {
  const fromBreadcrumb = hostOf(item?.breadcrumb);
  if (fromBreadcrumb) return fromBreadcrumb;
  const fromDomain = hostOf(item?.domain);
  if (fromDomain && fromDomain !== "google.com") return fromDomain;
  const siteName = typeof item?.website_name === "string" ? item.website_name : "";
  const network = siteName.split("·")[0].trim().toLowerCase();
  return SITE_NAME_HOSTS[network] ?? hostOf(siteName);
}

/** Lee una respuesta ya recibida. Exportada para probarla con respuestas reales guardadas. */
export function readPaidSerp(data: any): PaidSerpProbe | "retry" {
  const task = Array.isArray(data?.tasks) ? data.tasks[0] : undefined;
  // Lista de tareas vacía o error pasajero del lado del proveedor: vale un reintento.
  if (!task || task.status_code === 40104 || Number(task.status_code) >= 50000) return "retry";
  const costUsd = Number.isFinite(Number(data?.cost)) ? Number(data.cost) : PAID_SERP_UNIT_USD;
  if (task.status_code !== 20000) return { status: "failed", reason: "invalid-response", costUsd };
  const items: any[] = Array.isArray(task.result?.[0]?.items) ? task.result[0].items : [];
  const organic = items.filter((item) => item?.type === "organic");
  if (!organic.length) return { status: "failed", reason: "empty-results", costUsd };
  const domains = organic.map(resultHost).filter((host): host is string => host !== null);
  if (!domains.length) return { status: "failed", reason: "invalid-response", costUsd };
  const hasAnswerBox = items.some((item) => ANSWER_BOX_TYPES.has(item?.type));
  return { status: "classified", assessment: assessSerp({ domains, hasAnswerBox }), costUsd };
}

/**
 * Una consulta contra el SERP uruguayo (Uruguay, español, escritorio, primera página).
 *
 * Como `probeSerp`: devuelve una categoría segura cuando falla y nunca guarda el error, su URL,
 * sus cabeceras (ahí viaja la credencial) ni la respuesta.
 *
 * 30 s y no los 12 del servidor propio: acá cada consulta la resuelve el proveedor en vivo contra
 * Google, y una que se corta por tiempo igual puede cobrarse. Son a lo sumo 40 por corrida.
 */
export async function probePaidSerp(
  query: string,
  auth: string,
  timeoutMs = 30000
): Promise<PaidSerpProbe> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await axios.post(
        ENDPOINT,
        [{ keyword: query, location_code: LOCATION_UY, language_code: "es", device: "desktop", depth: 10 }],
        { timeout: timeoutMs, headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" } }
      );
      const read = readPaidSerp(res.data);
      if (read !== "retry") return read;
    } catch (error: unknown) {
      return failureOf(error);
    }
  }
  return { status: "failed", reason: "invalid-response" };
}

/** True cuando la cola guardada ya pagó su SERP hace menos de `PAID_SERP_MIN_DAYS_BETWEEN_RUNS`. */
export function paidSerpRanRecently(
  previous: { serpRun?: { provider?: string; attempted?: number; startedAt?: string } } | null,
  now = Date.now()
): boolean {
  const run = previous?.serpRun;
  if (!run || run.provider !== "dataforseo" || !run.attempted) return false;
  const started = Date.parse(run.startedAt ?? "");
  if (!Number.isFinite(started)) return false;
  return now - started < PAID_SERP_MIN_DAYS_BETWEEN_RUNS * 86400000;
}
