// La pregunta a Gemini (con búsqueda de Google) y la regla que decide si la respuesta se guarda.
//
// Precisión sobre recall: un resumen inventado de un comercio que no existe es peor que ninguno,
// porque la página lo pondría al lado de un descuento real. Por eso una respuesta se acepta sólo si
//   - el modelo dice found=true con confianza alta o media,
//   - la búsqueda trajo fuentes (sin fuentes, el modelo contestó de memoria),
//   - y alguna fuente (título o URL) o el propio texto nombra a la marca.
// El sitio oficial y el Instagram, además, tienen que estar ENTRE las fuentes: nunca se adivina una
// URL por el nombre.
import type { GroundedReply } from "../gemini";
import {
  capText,
  dropLocationDetails,
  cleanProse,
  hostLabels,
  hostOf,
  labelMatchesBrand,
  mentionsBrand,
  normalizeText,
} from "./text";
import type { BrandCandidate, BrandSource, ModelAnswer } from "./types";

export const SUMMARY_MAX = 140;
export const DESCRIPTION_MAX = 600;
export const MAX_TAGS = 4;
export const MAX_SOURCES = 3;
/**
 * Versión de las reglas del texto. 2 (2026-12-20): la descripción ya no lleva calle, número ni
 * horario. Un resumen guardado con una versión anterior que los trae se vuelve a pedir (ver
 * `isDue` en candidates.ts): en una marca con varios locales esa dirección es la de uno solo.
 */
export const BRAND_TEXT_VERSION = 2;

export function brandPrompt(brand: BrandCandidate): string {
  const lines = [
    `Buscá en la web el comercio uruguayo «${brand.name}».`,
    brand.categories.length ? `Rubro según un catálogo de descuentos bancarios: ${brand.categories.slice(0, 3).join(", ")}.` : "",
    brand.keywords.length ? `Palabras clave del catálogo: ${brand.keywords.slice(0, 8).join(", ")}.` : "",
    brand.locations < 1
      ? "Opera en Uruguay; el catálogo no le conoce un local con dirección (puede vender sólo por internet)."
      : brand.departments.length
        ? `Tiene ${brand.locations} local(es); zona aproximada: ${brand.departments.slice(0, 3).join(", ")} (Uruguay).`
        : `Tiene ${brand.locations} local(es) en Uruguay.`,
    "",
    "Contestá SÓLO con un objeto JSON, sin texto antes ni después, con estas claves:",
    '{"found": boolean, "summary": string|null, "description": string|null, "tags": string[], "website": string|null, "instagram": string|null, "confidence": "high"|"medium"|"low"}',
    "",
    "Reglas:",
    "- Si no encontrás este comercio en Uruguay, found=false y el resto en null o vacío. No inventes nada.",
    "- Si el nombre corresponde a varios comercios distintos y no podés saber cuál es, found=false.",
    `- summary: UNA línea en español neutro (rioplatense sin modismos), de hasta ${SUMMARY_MAX} caracteres, que diga qué es el comercio y qué vende o hace. Ejemplo: "Hamburguesería con locales en Montevideo; hamburguesas, papas y milkshakes."`,
    `- description: 2 a 4 oraciones fácticas, hasta ${DESCRIPTION_MAX} caracteres: qué vende o qué servicio da, su estilo y en qué ciudad o barrio está. Sin opiniones ni publicidad.`,
    "- Nunca escribas calles, números de puerta ni horarios: cada local ya muestra su dirección en el mapa y un horario cambia.",
    "- Nunca incluyas teléfonos, correos, precios ni descuentos en summary o description.",
    "- tags: hasta 4 palabras en minúscula que describan el rubro o los productos.",
    "- website: la URL del sitio oficial del comercio SÓLO si aparece en lo que encontraste; si no, null. No la deduzcas del nombre.",
    "- instagram: la URL del perfil oficial de Instagram (https://www.instagram.com/usuario/) SÓLO si aparece en lo que encontraste; si no, null.",
    "- confidence: qué tan seguro estás de que la información es de ESTE comercio en Uruguay.",
  ];
  return lines.filter((line, i) => line !== "" || i > 0).join("\n");
}

/**
 * La respuesta del modelo como objeto. La búsqueda de Google no se puede combinar con el modo JSON
 * de Gemini, así que viene como texto: se sacan las vallas de código, se toma el primer objeto y se
 * valida cada campo. Cualquier cosa que no parsee es null, nunca una reparación a mano.
 */
export function parseAnswer(text: string): ModelAnswer | null {
  const stripped = String(text || "").replace(/```(?:json)?/gi, "").trim();
  const start = stripped.indexOf("{");
  const end = stripped.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let raw: any;
  try {
    raw = JSON.parse(stripped.slice(start, end + 1));
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object" || typeof raw.found !== "boolean") return null;
  const str = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);
  const confidence = ["high", "medium", "low"].includes(raw.confidence) ? raw.confidence : "low";
  return {
    found: raw.found,
    summary: str(raw.summary),
    description: str(raw.description),
    tags: Array.isArray(raw.tags) ? raw.tags.filter((tag: unknown): tag is string => typeof tag === "string") : [],
    website: str(raw.website),
    instagram: str(raw.instagram),
    confidence,
  };
}

/** Hosts que nunca son "el sitio oficial" de un comercio: redes, mercados, buscadores, guías. */
const NOT_OFFICIAL = [
  "instagram.com", "facebook.com", "fb.com", "tiktok.com", "twitter.com", "x.com", "youtube.com", "linkedin.com",
  "wikipedia.org", "google.com", "goo.gl", "maps.app.goo.gl", "tripadvisor.com", "tripadvisor.com.uy",
  "mercadolibre.com.uy", "mercadolibre.com", "pedidosya.com.uy", "pedidosya.com", "rappi.com.uy", "rappi.com",
  "bankos.uy", "itau.com.uy", "bbva.com.uy", "santander.com.uy", "scotiabank.com.uy", "brou.com.uy", "oca.com.uy",
  "clubelpais.com.uy", "mercadopago.com.uy", "prex.com.uy", "anda.com.uy", "elpais.com.uy", "montevideo.com.uy",
  "infonegocios.com.uy", "paginasamarillas.com.uy", "cylex-uruguay.com", "guia.com.uy", "foursquare.com",
  "yelp.com", "linktr.ee", "wa.me", "whatsapp.com", "vertexaisearch.cloud.google.com",
];

export function isOfficialCandidateHost(host: string): boolean {
  if (!host) return false;
  return !NOT_OFFICIAL.some((blocked) => host === blocked || host.endsWith(`.${blocked}`));
}

/** El usuario de una URL de PERFIL de Instagram, o null (un post, un reel o una búsqueda no son perfiles). */
export function instagramHandle(url: string | null | undefined): string | null {
  if (!url) return null;
  const match = /^https?:\/\/(?:www\.|m\.)?instagram\.com\/([A-Za-z0-9._]{2,30})\/?(?:[?#].*)?$/i.exec(url.trim());
  if (!match) return null;
  const handle = match[1]!.toLowerCase();
  if (["p", "reel", "reels", "explore", "stories", "accounts", "tv", "about", "developer", "legal"].includes(handle)) return null;
  return handle;
}

export interface ReplyVerdict {
  status: "ok" | "not_found" | "error";
  /** Por qué se rechazó (para el log; no se publica). */
  reason: string;
  summary: string | null;
  description: string | null;
  tags: string[];
  /** Sitio oficial PROPUESTO: falta confirmar dominio o título contra la marca (site.ts). */
  website: string | null;
  /** true si el dominio ya nombra a la marca: no hace falta leer el título para quedárselo. */
  websiteDomainMatches: boolean;
  instagram: string | null;
  sources: BrandSource[];
  confidence: ModelAnswer["confidence"] | null;
}

const empty = (status: ReplyVerdict["status"], reason: string, confidence: ReplyVerdict["confidence"] = null): ReplyVerdict => ({
  status,
  reason,
  summary: null,
  description: null,
  tags: [],
  website: null,
  websiteDomainMatches: false,
  instagram: null,
  sources: [],
  confidence,
});

export function cleanTags(tags: readonly string[]): string[] {
  const out: string[] = [];
  for (const tag of tags) {
    const clean = tag.toLowerCase().replace(/[#"]/g, "").replace(/\s+/g, " ").trim().slice(0, 30);
    if (clean && !out.includes(clean)) out.push(clean);
    if (out.length >= MAX_TAGS) break;
  }
  return out;
}

/** Las fuentes de la búsqueda, con la URL resuelta y el título (el dominio) de cada una. */
export function replySources(reply: Pick<GroundedReply, "chunks" | "resolvedByChunk" | "sourceUris">): BrandSource[] {
  const out: BrandSource[] = [];
  const chunks = reply.chunks ?? [];
  const resolved = reply.resolvedByChunk ?? [];
  if (chunks.length && resolved.length) {
    chunks.forEach((chunk, i) => {
      const url = resolved[i];
      if (url && !out.some((source) => source.url === url)) out.push({ title: (chunk.web?.title ?? hostOf(url)).slice(0, 160), url });
    });
  } else {
    for (const url of reply.sourceUris) if (!out.some((source) => source.url === url)) out.push({ title: hostOf(url), url });
  }
  return out;
}

/** El veredicto sobre UNA respuesta de Gemini. `reply` null (cuota, red) no llega acá: no se guarda. */
export function judgeReply(brand: BrandCandidate, reply: Pick<GroundedReply, "text" | "sourceUris" | "chunks" | "resolvedByChunk">): ReplyVerdict {
  const answer = parseAnswer(reply.text);
  if (!answer) return empty("error", "unparseable");
  if (!answer.found) return empty("not_found", "model: not found", answer.confidence);
  if (answer.confidence === "low") return empty("not_found", "low confidence", answer.confidence);

  const sources = replySources(reply);
  if (!sources.length) return empty("not_found", "no grounding sources", answer.confidence);

  const summary = capText(cleanProse(answer.summary), SUMMARY_MAX);
  if (summary.length < 12) return empty("not_found", "empty summary", answer.confidence);
  const description = capText(dropLocationDetails(cleanProse(answer.description), brand.name), DESCRIPTION_MAX) || null;

  // La marca tiene que aparecer en alguna fuente (título o URL) o en lo que el modelo escribió.
  const named =
    sources.some((source) => mentionsBrand(`${source.title} ${source.url}`, brand.name)) ||
    mentionsBrand(`${summary} ${description ?? ""}`, brand.name);
  if (!named) return empty("not_found", "brand not named by sources or answer", answer.confidence);

  // Sitio oficial: sólo si su host está entre las fuentes y no es una red, un mercado o una guía.
  let website: string | null = null;
  let websiteDomainMatches = false;
  if (answer.website) {
    const host = hostOf(/^https?:\/\//i.test(answer.website) ? answer.website : `https://${answer.website}`);
    const cited = sources.some((source) => {
      const sourceHost = hostOf(source.url);
      return sourceHost === host || normalizeText(source.title).replace(/ /g, "") === host.replace(/[^a-z0-9]/g, "");
    });
    if (host && cited && isOfficialCandidateHost(host)) {
      website = `https://${host}/`;
      websiteDomainMatches = hostLabels(host).some((label) => labelMatchesBrand(label, brand.name));
    }
  }

  // Instagram: un perfil (no un post) que esté entre las fuentes y cuyo usuario nombre a la marca.
  let instagram: string | null = null;
  const handle = instagramHandle(answer.instagram);
  if (handle && labelMatchesBrand(handle, brand.name)) {
    const cited = sources.some((source) => instagramHandle(source.url) === handle);
    if (cited) instagram = `https://www.instagram.com/${handle}/`;
  }

  return {
    status: "ok",
    reason: "accepted",
    summary,
    description,
    tags: cleanTags(answer.tags),
    website,
    websiteDomainMatches,
    instagram,
    sources: sources.slice(0, MAX_SOURCES),
    confidence: answer.confidence,
  };
}
