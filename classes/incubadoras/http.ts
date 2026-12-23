// Lectura de páginas públicas con la identidad del sitio a la vista y un pedido por vez.
import axios from "axios";
import type { SiteCheck } from "./types";

const USER_AGENT = "Mozilla/5.0 (compatible; CambioUruguayBot/1.0; +https://cambio-uruguay.com)";
const TIMEOUT_MS = 20_000;
const RETRY_WAIT_MS = 5_000;
const REQUEST_GAP_MS = 700;

const sleep = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

export interface Http {
  get(url: string): Promise<string>;
  /** Un formulario que contesta JSON. */
  postForm<T>(url: string, form: URLSearchParams): Promise<T>;
}

/** Todo lo que lee una corrida sale por acá: con pausa entre pedidos y un reintento. Lanza si no es 200. */
export function politeHttp(gapMs = REQUEST_GAP_MS): Http {
  const read = async <T>(request: () => Promise<{ data: T }>): Promise<T> => {
    await sleep(gapMs);
    try {
      return (await request()).data;
    } catch {
      await sleep(RETRY_WAIT_MS);
      return (await request()).data;
    }
  };
  const options = { timeout: TIMEOUT_MS, headers: { "User-Agent": USER_AGENT } };
  return {
    get: url => read(() => axios.get<string>(url, { ...options, responseType: "text" })),
    postForm: <T>(url: string, form: URLSearchParams) => read(() => axios.post<T>(url, form, options)),
  };
}

/** La dirección de una página pública, o `null` si no lo es: ni IP, ni localhost, ni un host interno. */
export function publicUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    const host = url.hostname.toLowerCase();
    // Un nombre con punto y letras al final.
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host) || /\.(local|internal|localhost)$/.test(host)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

const SOCIAL_HOST = /(^|\.)(linktr\.ee|instagram\.com|facebook\.com|linkedin\.com|twitter\.com|x\.com|youtube\.com|tiktok\.com)$/;

/** La dirección declarada en una ficha, o `null` si no es un sitio público propio. */
export function ownSiteUrl(raw: string | null): string | null {
  const url = publicUrl(raw);
  return url && !SOCIAL_HOST.test(new URL(url).hostname.toLowerCase()) ? url : null;
}

const GONE_CODES = new Set(["ENOTFOUND", "ECONNREFUSED"]);

/**
 * ¿El sitio contesta? Cualquier respuesta HTTP que no sea 404, 410 o 5xx cuenta como en línea; un
 * dominio que ya no existe, como caído. Un tiempo agotado no dice nada: `null`, y queda lo anterior.
 */
export async function checkSite(url: string): Promise<SiteCheck["status"] | null> {
  try {
    const response = await axios.get(url, {
      timeout: TIMEOUT_MS,
      maxRedirects: 5,
      maxContentLength: 5_000_000,
      responseType: "text",
      headers: { "User-Agent": USER_AGENT },
      validateStatus: () => true,
    });
    return response.status === 404 || response.status === 410 || response.status >= 500 ? "down" : "up";
  } catch (error) {
    return GONE_CODES.has((error as { code?: string }).code ?? "") ? "down" : null;
  }
}
