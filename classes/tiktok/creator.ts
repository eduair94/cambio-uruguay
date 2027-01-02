// Los últimos videos de un canal, por la MISMA inserción del creador que lee la fuente TikTok del
// directorio (classes/rentals/sources/tiktok/embed.ts: HTTP plano desde la IP del VPS, 36 de 36
// cuentas leídas). Acá hace falta además `playAddr`, el archivo del video: medido el 2026-12-01, se
// baja con un GET plano y un Referer de tiktok.com (5-6 MB por un video de 2,5 minutos a 540p).
// `playAddr` y las portadas vienen FIRMADOS y vencen en horas: se usan en la misma corrida, nunca se
// guardan.
import { createTimeFromId } from "../rentals/sources/tiktok/embed";
import { TIKTOK_HEADERS } from "../rentals/sources/tiktok/page";

export interface ChannelVideo {
  id: string;
  url: string;
  caption: string;
  /** Unix segundos, del propio id. */
  createTime: number;
  /** Firmado, vence en horas. */
  playAddr: string | null;
  /** Portada, firmada: vence en horas. Quien la quiera mostrar la copia (classes/videos/tiktok.ts). */
  cover: string | null;
  /** Reproducciones según TikTok en el momento de la lectura; null si no vino. */
  plays: number | null;
}

export interface ChannelRead {
  videos: ChannelVideo[];
  nickname: string;
  /** La presentación de la cuenta; falta si no se pudo leer. */
  bio?: string;
  /** null = se leyó; si no, por qué no. */
  failure: string | null;
}

const STATE = /<script id="__FRONTITY_CONNECT_STATE__"[^>]*>([\s\S]*?)<\/script>/;
const ID = /^\d{15,25}$/;
const HANDLE = /^[\w.-]{1,80}$/;
const HTTPS = /^https:\/\/[^\s"'<>]+$/;

const text = (value: unknown, max: number): string => (typeof value === "string" ? value.slice(0, max).trim() : "");

export function parseChannelEmbed(html: string, handle: string): ChannelRead {
  const match = STATE.exec(String(html || ""));
  if (!match) return { videos: [], nickname: "", failure: "sin estado en la página" };
  let page: any;
  try {
    const state = JSON.parse(match[1]!);
    const data = state?.source?.data ?? {};
    page = data[`/embed/@${handle}`] || Object.values(data)[0];
  } catch {
    return { videos: [], nickname: "", failure: "estado ilegible" };
  }
  if (!page) return { videos: [], nickname: "", failure: "estado sin datos" };
  if (page.isError === true || page.pageName === "error") return { videos: [], nickname: "", failure: "la cuenta no existe" };
  const user = page.userInfo || {};
  const uniqueId = HANDLE.test(text(user.uniqueId, 80)) ? text(user.uniqueId, 80) : handle;
  const videos: ChannelVideo[] = [];
  for (const raw of Array.isArray(page.videoList) ? page.videoList : []) {
    const id = text(raw?.id, 32);
    if (!ID.test(id) || raw?.privateItem === true) continue;
    const createTime = createTimeFromId(id);
    if (!createTime) continue;
    const playAddr = text(raw?.playAddr, 4_000);
    const cover = [raw?.coverUrl, raw?.originCoverUrl].map(value => text(value, 2_048)).find(value => HTTPS.test(value)) ?? null;
    const plays = typeof raw?.playCount === "number" && Number.isFinite(raw.playCount) && raw.playCount >= 0 ? Math.round(raw.playCount) : null;
    videos.push({
      id,
      url: `https://www.tiktok.com/@${uniqueId}/video/${id}`,
      caption: text(raw?.desc, 4_000),
      createTime,
      playAddr: HTTPS.test(playAddr) ? playAddr : null,
      cover,
      plays,
    });
  }
  return { videos, nickname: text(user.nickname, 120), bio: text(user.signature, 400), failure: null };
}

export async function readChannel(handle: string, fetchImpl: typeof fetch = fetch): Promise<ChannelRead> {
  if (!HANDLE.test(handle)) return { videos: [], nickname: "", failure: "usuario inválido" };
  try {
    const response = await fetchImpl(`https://www.tiktok.com/embed/@${encodeURIComponent(handle)}`, {
      headers: TIKTOK_HEADERS,
      redirect: "follow",
      signal: AbortSignal.timeout(30_000),
    });
    const read = parseChannelEmbed(await response.text(), handle);
    return read.failure && !response.ok ? { ...read, failure: `HTTP ${response.status}` } : read;
  } catch (error) {
    return { videos: [], nickname: "", failure: `red: ${String((error as Error)?.name || "Error")}` };
  }
}

/** Primera frase de la leyenda, sin emojis: el título que se muestra. Nunca más de 110 caracteres. */
export function titleFromCaption(caption: string): string {
  const clean = (value: string): string =>
    value.replace(/[\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}]/gu, " ").replace(/#\S+/g, " ").replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
  // Un emoji corta: el canal lo usa como punto ("… | PARTE 8 💀 Hoy sufrimos…").
  const chunks = String(caption || "").split(/\p{Extended_Pictographic}+/u).map(clean).filter(chunk => chunk.length >= 8);
  const flat = chunks[0] ?? clean(String(caption || "").replace(/\p{Extended_Pictographic}+/gu, " "));
  // El segmento se titula hasta "PARTE N"; si no, hasta el primer punto.
  const part = /^(.{8,}?\bparte\s+\d+)/i.exec(flat);
  const cut = part ? part[1]! : (/^(.{8,}?[.!?])(\s|$)/.exec(flat)?.[1] ?? flat);
  // En el último espacio, no a mitad de palabra; una "palabra" sin espacios se corta donde llega.
  return cut.length > 110 ? `${cut.slice(0, 108).replace(/\s+\S*$/, "").slice(0, 107).trimEnd()}…` : cut;
}
