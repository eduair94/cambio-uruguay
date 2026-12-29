// Arctic Shift (archivo público de Reddit): trae todo lo publicado en r/CharruaDevs en un rango,
// incluso lo que después se borró. El job pide cada corrida los dos últimos meses completos: así
// recalcula las filas mensuales y recoge lo que el archivo ingirió tarde.
import { SUB } from "./types";

const BASE = "https://arctic-shift.photon-reddit.com/api";
const UA = "cambio-uruguay/1.0 (+https://cambio-uruguay.com/mercado-it-uruguay)";
// Los posts NO llevan `fields`: la lista blanca de Arctic Shift rechaza permalink/upvote_ratio con
// un 400, y un 400 acá significa "la consulta está mal", nunca "el mes vino vacío".
const COMMENT_FIELDS = "id,link_id,parent_id,created_utc,body,author,score";
// Ventana máxima de cada pedido (segundos).
const WINDOW_S = 7 * 86400;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Arctic Shift no contestó tras todos los reintentos: caída suya, no una consulta mal hecha. */
export class ArcticUnavailableError extends Error {
  constructor(cause: string) {
    super(`arctic-shift sin respuesta: ${cause}`);
    this.name = "ArcticUnavailableError";
  }
}

async function getPage(url: string): Promise<Array<{ id: string; created_utc: number }>> {
  let last = "";
  for (let attempt = 0; attempt < 6; attempt++) {
    let res: Response | null = null;
    let json: { data?: Array<{ id: string; created_utc: number }> | null } = {};
    try {
      res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(60_000) });
      // Un cuerpo que se corta o una página HTML con 200 también es "no contestó".
      if (res.ok) json = (await res.json()) as typeof json;
    } catch (e) {
      last = String(e);
      res = null;
    }
    if (!res) {
      await sleep(3000 * (attempt + 1));
      continue;
    }
    if (res.status === 429 || res.status >= 500) {
      last = `HTTP ${res.status}`;
      await sleep((Number(res.headers.get("retry-after")) || 5 * (attempt + 1)) * 1000);
      continue;
    }
    if (!res.ok) {
      const body = (await res.text()).slice(0, 160);
      // Arctic Shift contesta 422 "Timeout. Maybe slow down a bit" cuando SU consulta vence por
      // carga (CAMBIO-URUGUAY-BACKEND-1T, 22/11/2026): es transitorio y pide bajar el ritmo, así
      // que se espera más y se reintenta. Cualquier otro 4xx sigue siendo "la consulta está mal".
      if (res.status === 422 && /timeout/i.test(body)) {
        last = `HTTP 422: ${body}`;
        await sleep(15000 * (attempt + 1));
        continue;
      }
      throw new Error(`arctic-shift HTTP ${res.status}: ${body}`);
    }
    return json.data ?? [];
  }
  throw new ArcticUnavailableError(last);
}

export async function fetchRange<T extends { id: string; created_utc: number }>(
  kind: "posts" | "comments",
  fromUtc: number,
  toUtc: number
): Promise<T[]> {
  const seen = new Set<string>();
  const out: T[] = [];
  let after = fromUtc - 1;
  for (let guard = 0; guard < 20000; guard++) {
    const fields = kind === "comments" ? `&fields=${COMMENT_FIELDS}` : "";
    // Nunca se pide el rango entero: Arctic Shift agota SU tiempo con ventanas largas y contesta
    // 422 "Timeout. Maybe slow down a bit" aunque se espere (CAMBIO-URUGUAY-BACKEND-1T, 13/12/2026,
    // seis reintentos sobre los dos meses completos). Con 7 días contesta (medido en tiendas, 9/12).
    const before = Math.min(toUtc, after + WINDOW_S);
    const url = `${BASE}/${kind}/search?subreddit=${SUB}&after=${after}&before=${before}&sort=asc&limit=auto${fields}`;
    const data = await getPage(url);
    if (!data.length) {
      // Una ventana vacía no es el final del rango: se pasa a la siguiente.
      if (before >= toUtc) break;
      after = before - 1;
      continue;
    }
    let fresh = 0;
    for (const o of data) {
      if (seen.has(o.id)) continue;
      seen.add(o.id);
      out.push(o as T);
      fresh++;
    }
    const last = data[data.length - 1].created_utc;
    // Si la página entera ya estaba vista, avanzar un segundo: `after` crece siempre, así termina.
    after = fresh === 0 ? last + 1 : last;
    if (after >= toUtc) break;
  }
  return out;
}
