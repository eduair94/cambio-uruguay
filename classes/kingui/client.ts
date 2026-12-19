import axios from "axios";
import type { KinguiSourceInput } from "./refresh";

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
      "User-Agent": "CambioUruguayBot/1.0 (+https://cambio-uruguay.com)",
    },
    validateStatus: (status: number) => status >= 200 && status < 300,
  };
  const [compact, native] = await Promise.all([
    axios.get<string>(KINGUI_COMPACT_URL, config),
    axios.get<string>(KINGUI_NATIVE_URL, config),
  ]);
  return {
    compact: compact.data,
    native: native.data,
    workerHtml: "",
    bases: {},
  };
}
