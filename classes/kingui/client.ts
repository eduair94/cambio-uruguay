import axios from "axios";
import type { KinguiSourceInput } from "./refresh";
import type { KinguiEtags } from "./types";

const USER_AGENT = "CambioUruguayBot/1.0 (+https://cambio-uruguay.com)";

export const KINGUI_COMPACT_URL = "https://tengui.app/buscar.json";
export const KINGUI_NATIVE_URL =
  "https://descuentos-tarjetas.fab-kremer.workers.dev/catalogo.json";

export async function fetchKinguiSources(
  timeoutMs = 45_000,
): Promise<KinguiSourceInput> {
  const config = {
    timeout: timeoutMs,
    responseType: "text" as const,
    headers: {
      Accept: "*/*",
      "User-Agent": USER_AGENT,
    },
    validateStatus: (status: number) => status >= 200 && status < 300,
  };
  const [compact, native] = await Promise.all([
    axios.get<string>(KINGUI_COMPACT_URL, config),
    axios.get<string>(KINGUI_NATIVE_URL, config),
  ]);
  const etags = {
    compact: etagOf(compact.headers),
    native: etagOf(native.headers),
  };
  return {
    compact: compact.data,
    native: native.data,
    workerHtml: "",
    bases: {},
    ...(etags.compact && etags.native ? { etags: etags as KinguiEtags } : {}),
  };
}

function etagOf(headers: unknown): string | null {
  const value = (headers as Record<string, unknown> | undefined)?.etag;
  // Comprimido o no, es el mismo archivo: el servidor marca `W/` sólo a la respuesta comprimida.
  return typeof value === "string" && value ? value.replace(/^W\//, "") : null;
}

/** ¿El archivo sigue siendo el de esa marca? 304 = sí; cualquier otra respuesta buena = cambió. */
async function sameFile(url: string, etag: string, timeoutMs: number): Promise<boolean> {
  const response = await axios.head(url, {
    timeout: timeoutMs,
    headers: { "If-None-Match": etag, "User-Agent": USER_AGENT },
    validateStatus: (status) => status === 304 || (status >= 200 && status < 300),
  });
  return response.status === 304 || etagOf(response.headers) === etag;
}

/**
 * ¿Tengui publicó algo desde la lectura que dejó estas marcas? Dos pedidos sin cuerpo. Sin marcas
 * guardadas no se sabe, así que cuenta como cambio. Tira si alguna de las dos fuentes no contesta.
 */
export async function kinguiChanged(
  etags: KinguiEtags | null | undefined,
  timeoutMs = 20_000,
): Promise<boolean> {
  if (!etags?.compact || !etags?.native) return true;
  const same = await Promise.all([
    sameFile(KINGUI_COMPACT_URL, etags.compact, timeoutMs),
    sameFile(KINGUI_NATIVE_URL, etags.native, timeoutMs),
  ]);
  return same.includes(false);
}
