// Cómo se ve el SERP uruguayo de una consulta, para decidir si vale la pena escribirla.
//
// Dos proveedores. Con credencial de DataForSEO (`./dataforseo`, pago, autorizado por el dueño el
// 20/12/2026) se usa ése; sin ella, el servidor de búsqueda que corre en el VPS
// (`google_search_server`, pm2, :5112), interno: sólo responde desde la propia máquina, que es
// donde corre este job. Si el proveedor falla, la evaluación conserva una categoría de fallo y el
// candidato queda sin clasificar — la cola sin clasificar sigue sirviendo, sólo hay que mirarla a
// mano.
import axios from "axios";
import { assessSerp, type SerpAssessment, type SerpFailure } from "./classify";
import { dataForSeoAuth, probePaidSerp, resultHost } from "./dataforseo";
import { failureOf } from "./serpFailure";

const BASE = process.env.SERP_SERVER_URL || "http://127.0.0.1:5112/google/";

/** `costUsd` sólo viene del proveedor pago: lo que esa consulta descontó del saldo. */
export type SerpProbe =
  | { status: "classified"; assessment: SerpAssessment; costUsd?: number }
  | (SerpFailure & { costUsd?: number });

function resultDomain(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname
      ? url.hostname
      : null;
  } catch {
    return null;
  }
}

/**
 * El dominio de un resultado del servidor propio. Google esconde el enlace detrás de su propia
 * redirección (`google.com/goto`), y ahí el sitio real viene en `domain`. Sin sitio, el resultado
 * no cuenta: tomarlo por google.com lo haría pasar por un competidor que no existe.
 */
function localResultDomain(result: any): string | null {
  const link = result?.link ?? result?.url;
  const hidden = typeof link === "string" && link.startsWith("https://www.google.com/goto?");
  return hidden ? resultHost(result) : resultDomain(result?.link) ?? resultDomain(result?.url);
}

/**
 * Una consulta contra el SERP uruguayo (gl=uy, es).
 *
 * Devuelve una categoría segura cuando falla o no se puede leer. Nunca guarda el error, su URL,
 * cabeceras ni respuesta. Una clasificación que falta no puede costar la corrida entera.
 */
// 12 s y no 25: son 25 sondas en serie, así que el tiempo máximo de la etapa es el timeout por
// veinticinco. Con 25 s la etapa podía tardar once minutos, y una consulta que tarda más de doce
// segundos casi siempre termina fallando igual.
//
// `paidAuth`: la credencial del proveedor pago; `null` lo saltea (una corrida de prueba no gasta).
export async function probeSerp(
  query: string,
  timeoutMs?: number,
  paidAuth: string | null = dataForSeoAuth()
): Promise<SerpProbe> {
  if (paidAuth) return probePaidSerp(query, paidAuth, timeoutMs);
  return probeLocalSerp(query, timeoutMs);
}

async function probeLocalSerp(query: string, timeoutMs = 12000): Promise<SerpProbe> {
  try {
    const res = await axios.get(BASE, {
      // `keep`: acá alcanza con el dominio, así que el servidor no le pide a Google cada enlace.
      params: { query, gl: "uy", lr: "lang_es", num: 8, hidden_links: "keep" },
      timeout: timeoutMs,
    });
    const data: any = res.data;
    if (!Array.isArray(data?.results)) return { status: "failed", reason: "invalid-response" };
    const results: any[] = data.results;
    if (!results.length) return { status: "failed", reason: "empty-results" };

    const domains = results
      .map(localResultDomain)
      .filter((domain): domain is string => domain !== null);
    if (!domains.length) return { status: "failed", reason: "invalid-response" };
    // `featured_snippet` viene siempre como objeto; lo que dice si existe es que traiga URL.
    const hasAnswerBox = Boolean(data?.featured_snippet?.url) || Boolean(data?.unit_converter?.result);

    return { status: "classified", assessment: assessSerp({ domains, hasAnswerBox }) };
  } catch (error: unknown) {
    return failureOf(error);
  }
}
