// Las páginas que cita una investigación, leídas como texto, y las copias de Internet Archive.
import axios from "axios";
import * as cheerio from "cheerio";
import { agentFor, rentedProxyUrl } from "../autos/sources/proxy";
import { publicUrl } from "./http";
import type { SiteArchive } from "./types";
import type { ReadPage } from "./verify";

const TIMEOUT_MS = 25_000;
const MAX_BYTES = 12_000_000;
const ARCHIVE = "https://web.archive.org";
/** Varios diarios contestan 403 a un cliente que no parece un navegador. */
const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
  "Accept-Language": "es-UY,es;q=0.9,en;q=0.6",
  "x-cambio-uruguay-bot": "https://cambio-uruguay.com",
};

/** Todo lo que la página dice: el título y las descripciones de la cabecera, y el cuerpo. */
export function pageText(html: string): string {
  const $ = cheerio.load(html);
  const head = $("title, meta[name='description'], meta[property^='og:']")
    .map((_, item) => $(item).attr("content") ?? $(item).text())
    .get();
  // Sin un espacio entre bloques, «Proyecto</h1><p>Texto» quedaría pegado; entre partes de una palabra
  // en negrita, no.
  $("body *").not("b, strong, i, em, span, u, mark, sup, sub").append(" ");
  return [...head, $("body").text()].join(" ");
}

async function pdfText(data: Uint8Array): Promise<string> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const { text } = await extractText(await getDocumentProxy(data), { mergePages: true });
  return text;
}

/** Los sitios viejos sirven latin-1: lo dice la cabecera o el propio marcado. */
function decode(data: Uint8Array, contentType: string): string {
  const head = new TextDecoder("latin1").decode(data.subarray(0, 2048));
  const charset = /charset=["']?([\w-]+)/i.exec(contentType)?.[1] ?? /charset=["']?([\w-]+)/i.exec(head)?.[1] ?? "utf-8";
  try {
    return new TextDecoder(charset).decode(data);
  } catch {
    return new TextDecoder().decode(data);
  }
}

/** El `timeout` de axios no cuenta mientras el proxy no contesta: sin su propio límite, uno colgado cuelga el job. */
function through(proxy: string) {
  const agent = agentFor(proxy);
  return { httpAgent: agent, httpsAgent: agent, proxy: false as const, signal: AbortSignal.timeout(TIMEOUT_MS) };
}

async function readText(url: string, accepts?: (finalUrl: string) => boolean, proxy?: string): Promise<string | null> {
  try {
    const { data, headers, request } = await axios.get<ArrayBuffer>(url, {
      timeout: TIMEOUT_MS,
      maxContentLength: MAX_BYTES,
      responseType: "arraybuffer",
      headers: HEADERS,
      ...(proxy && through(proxy)),
    });
    if (accepts && !accepts(String(request?.res?.responseUrl ?? url))) return null;
    const bytes = new Uint8Array(data);
    if (String.fromCharCode(...bytes.subarray(0, 4)) === "%PDF") return await pdfText(bytes);
    return pageText(decode(bytes, String(headers["content-type"] ?? "")));
  } catch {
    return null;
  }
}

/**
 * Una página de hoy, si después de las redirecciones sigue siendo de un sitio que se acepta. República
 * Microfinanzas y ACAC no le contestan al servidor: lo que no se lee directo se pide otra vez por el proxy.
 */
export async function readPageOf(raw: string, accepts: (finalUrl: string) => boolean): Promise<string | null> {
  const url = publicUrl(raw);
  const proxy = rentedProxyUrl();
  return url && ((await readText(url, accepts)) ?? (proxy ? readText(url, accepts, proxy) : null));
}

export const readCitedPage: ReadPage = async (raw, copy) => {
  const url = publicUrl(raw);
  return url && readText(copy === "live" ? url : `${ARCHIVE}/web/2/${url}`);
};

const month = (timestamp: string): string => `${timestamp.slice(0, 4)}-${timestamp.slice(4, 6)}`;

/** Desde cuándo y hasta cuándo hay copias del sitio; `null` si no hay ninguna o el archivo no contesta. */
export async function readArchive(site: string): Promise<SiteArchive | null> {
  const host = new URL(site).hostname;
  const query = new URLSearchParams({ url: host, output: "json", fl: "timestamp", collapse: "timestamp:6" });
  query.append("filter", "statuscode:200");
  try {
    const { data } = await axios.get<string[][]>(`${ARCHIVE}/cdx/search/cdx?${query}`, { timeout: TIMEOUT_MS * 2 });
    const stamps = data.slice(1).map(([stamp]) => stamp);
    if (!stamps.length) return null;
    const last = stamps[stamps.length - 1];
    return { first: month(stamps[0]), last: month(last), url: `${ARCHIVE}/web/${last}/http://${host}/` };
  } catch {
    return null;
  }
}
