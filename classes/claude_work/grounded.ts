// Una búsqueda web contestada por la OMEN 15, en la forma de `askGrounded` (classes/llm.ts).
import type { GroundedReply } from "../gemini";
import { askWork, type WorkAnswer } from "./queue";

const SCHEMA = {
  type: "object",
  properties: {
    answer: { type: "string" },
    sources: {
      type: "array",
      items: { type: "object", properties: { url: { type: "string" }, says: { type: "string" } }, required: ["url", "says"] },
    },
  },
  required: ["answer", "sources"],
} as const;

const system = (today: string): string =>
  `Buscás en la web para un sitio de Uruguay. Hoy es ${today}. Buscá siempre antes de contestar y abrí las páginas que uses; ` +
  "preferí la fuente oficial y la más nueva. En `answer` va exactamente lo que pide la pregunta, en el formato que pide y sin nada más. " +
  "En `sources`, cada página que sostiene la respuesta, con la dirección exacta, y en `says` una oración con lo que esa página dice.";

/** La misma página con o sin barra final, ancla o «www». */
export const samePage = (url: string): string => url.replace(/#.*$/, "").replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");

const hostOf = (url: string): string => samePage(url).split("/")[0].toLowerCase();

/**
 * Una dirección que no vio no es una fuente. Sin ninguna cita («SIN NOTICIAS») igual es una respuesta: el
 * que pregunta decide qué hacer con un dato que no trae fuente. `null` sólo si no buscó o no contestó.
 */
export function groundedOf({ value, pages }: Pick<WorkAnswer, "value" | "pages">): GroundedReply | null {
  const { answer, sources } = (value ?? {}) as { answer?: string; sources?: { url: string; says: string }[] };
  const seen = new Map(pages.map(url => [samePage(url), url]));
  const cited = (sources ?? []).filter(({ url }) => seen.has(samePage(url)));
  if (!answer?.trim() || !pages.length) return null;

  const urls = [...new Set([...cited.map(({ url }) => seen.get(samePage(url))!), ...pages])];
  return {
    text: answer.trim(),
    sourceUris: urls,
    resolvedByChunk: urls,
    chunks: urls.map(uri => ({ web: { uri, title: hostOf(uri) } })),
    supports: cited.map(({ url, says }) => ({
      segment: { text: says.trim(), endIndex: says.trim().length },
      groundingChunkIndices: [urls.indexOf(seen.get(samePage(url))!)],
    })),
  };
}

export async function askWorkGrounded(prompt: string): Promise<GroundedReply | null> {
  const today = new Date().toISOString().slice(0, 10);
  const answer = await askWork({ system: system(today), prompt, schema: SCHEMA, model: "sonnet" });
  return answer && groundedOf(answer);
}
