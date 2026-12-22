// Qué pregunta un hilo de r/AutosUy, en requisitos.
//
// El modelo LEE y no redacta: devuelve una clase y los requisitos que la persona escribió. Nada de lo
// que devuelve se publica como texto; la página se arma con plantillas y con los avisos del
// directorio. Un requisito fuera de la lista, o un modelo que el directorio no tiene, se descarta acá.
import { askJSON } from "../llm";
import type { RedditPostRaw } from "../reddit";
import { decodeEntities } from "../redditopps/text";
import {
  compareSlug,
  coveredBy,
  EMPTY_CRITERIA,
  QUESTION_BODIES,
  QUESTION_FUELS,
  QUESTION_TRANSMISSIONS,
  searchSlug,
  snapKm,
  snapPrice,
  validYear,
  type CarQuestionCriteria,
} from "./criteria";

export interface KnownModel {
  slug: string;
  brand: string;
  model: string;
  listings: number;
}

export type AskJson = <T>(prompt: string, schema: unknown, opts?: { system?: string }) => Promise<T | null>;

/** Lo que se guarda de un hilo: su id para no volver a leerlo, y a qué página lleva. */
export type ThreadVerdict =
  | { kind: "search"; slug: string; criteria: CarQuestionCriteria; path: null }
  | { kind: "compare"; slug: string; models: string[]; path: null }
  /** Ya hay una página del sitio que lo contesta. */
  | { kind: "covered"; slug: null; path: string }
  | { kind: "other"; slug: null; path: null };

const OTHER: ThreadVerdict = Object.freeze({ kind: "other", slug: null, path: null });
export const CLASSIFY_BATCH = 10;
const BODY_MAX = 900;
const COMPARE_MAX = 3;

export const CLASSIFY_SYSTEM = `Clasificás hilos de un foro uruguayo de autos. Por cada hilo decís qué clase de pregunta es y qué requisitos ESCRIBIÓ la persona.

Clases (kind):
- "search": quiere comprar un auto usado, o le da igual usado o nuevo, y pide qué comprar, dónde o si existe algo con ciertos requisitos.
- "compare": duda entre dos o tres modelos que nombra, o pregunta si le conviene cambiar uno por otro.
- "other": todo lo demás: talleres, repuestos, fallas, trámites, seguros, noticias, fotos, ventas, quejas, experiencias con un modelo que ya tiene, y compras donde sólo acepta un auto 0 km.

Requisitos: poné sólo lo que la persona escribió. Lo que no dijo va en null; no deduzcas ni completes.
- models: marca y modelo de cada auto que quiere comprar o comparar ("Suzuki Swift", "Hyundai HB20"). Si nombra uno solo de ejemplo entre varias ideas, no lo pongas. No pongas el auto que vende o que ya tiene, salvo que pregunte si cambiarlo por otro.
- body: sedan, hatchback, suv, pickup, rural, furgon o monovolumen, sólo si lo pide. "Camioneta" a secas es suv.
- fuel: nafta, diesel, electrico o hibrido, sólo si pide uno solo.
- transmission: manual o automatica, sólo si la pide.
- yearMin: el año más viejo que acepta.
- kmMax: el máximo de kilómetros que acepta.
- priceMaxUsd: el tope que puede gastar en total, en dólares ("10k" = 10000; "entre 8 y 10 mil" = 10000).`;

const nullable = (type: string, extra: object = {}): object => ({ type, nullable: true, ...extra });
export const CLASSIFY_SCHEMA = {
  type: "OBJECT",
  properties: {
    threads: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          id: { type: "STRING" },
          kind: { type: "STRING", enum: ["search", "compare", "other"] },
          models: { type: "ARRAY", items: { type: "STRING" } },
          body: nullable("STRING"),
          fuel: nullable("STRING"),
          transmission: nullable("STRING"),
          yearMin: nullable("INTEGER"),
          kmMax: nullable("INTEGER"),
          priceMaxUsd: nullable("INTEGER"),
        },
        required: ["id", "kind", "models"],
      },
    },
  },
  required: ["threads"],
};

export interface RawThread {
  id?: unknown;
  kind?: unknown;
  models?: unknown;
  body?: unknown;
  fuel?: unknown;
  transmission?: unknown;
  yearMin?: unknown;
  kmMax?: unknown;
  priceMaxUsd?: unknown;
}

const fold = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

/**
 * «Hyundai HB20» → `hyundai-hb20`. Sólo un nombre entero: «Onix» no es «Onix Plus». Si dos marcas
 * comparten el nombre del modelo y la persona no dijo la marca, no se adivina.
 */
export function resolveModel(name: string, models: readonly KnownModel[]): string | null {
  const wanted = fold(name);
  if (!wanted) return null;
  const full = models.find((item) => fold(`${item.brand} ${item.model}`) === wanted);
  if (full) return full.slug;
  const byName = models.filter((item) => fold(item.model) === wanted);
  return byName.length === 1 ? byName[0]!.slug : null;
}

const oneOf = <T extends string>(value: unknown, allowed: readonly T[]): T | null =>
  allowed.find((item) => item === value) ?? null;

/** Lo que contestó el modelo, contra las listas del sitio. Todo lo que no encaja deja de contar. */
export function toVerdict(raw: RawThread, models: readonly KnownModel[], currentYear: number): ThreadVerdict {
  const named = Array.isArray(raw.models) ? raw.models.filter((item): item is string => typeof item === "string") : [];
  const slugs = named.map((name) => resolveModel(name, models));
  const known = [...new Set(slugs.filter((slug): slug is string => slug !== null))];

  if (raw.kind === "compare") {
    // Falta uno de los modelos (un 0 km que recién llegó, un nombre que no se entendió): comparar el
    // resto contestaría otra pregunta.
    if (slugs.includes(null) || known.length < 2 || known.length > COMPARE_MAX) return OTHER;
    return { kind: "compare", slug: compareSlug(known), models: [...known].sort(), path: null };
  }
  if (raw.kind !== "search") return OTHER;

  // Nombró un auto que el directorio no conoce: contestarle con «cualquier modelo» es otra pregunta.
  if (named.length === 1 && known.length === 0) return OTHER;
  const criteria: CarQuestionCriteria = {
    ...EMPTY_CRITERIA,
    model: named.length === 1 ? known[0]! : null,
    body: oneOf(raw.body, QUESTION_BODIES),
    fuel: oneOf(raw.fuel, QUESTION_FUELS),
    transmission: oneOf(raw.transmission, QUESTION_TRANSMISSIONS),
    yearMin: validYear(raw.yearMin, currentYear),
    kmMax: snapKm(raw.kmMax),
    priceMax: snapPrice(raw.priceMaxUsd),
  };
  // El modelo ya dice la carrocería: pedir «Hilux» y «pick-up» es pedir lo mismo dos veces.
  if (criteria.model) criteria.body = null;
  const path = coveredBy(criteria);
  return path ? { kind: "covered", slug: null, path } : { kind: "search", slug: searchSlug(criteria), criteria, path: null };
}

const oneLine = (text: string, max: number): string => text.replace(/\s+/g, " ").trim().slice(0, max);

/** El lote que lee el modelo. Sin autor y sin enlace: no hacen falta para saber qué se pregunta. */
export function buildClassifyPrompt(posts: readonly RedditPostRaw[]): string {
  const blocks = posts.map((post) =>
    [
      `### id: ${post.id}`,
      `Título: ${oneLine(decodeEntities(post.title), 300)}`,
      `Texto: ${oneLine(decodeEntities(post.selftext), BODY_MAX) || "(sin texto)"}`,
    ].join("\n")
  );
  return `Clasificá estos ${posts.length} hilos. Devolvé uno por cada id.\n\n${blocks.join("\n\n")}`;
}

/** `null` si la llamada falló entera: el lote se reintenta mañana, no se guarda como «other». */
export async function classifyBatch(
  posts: readonly RedditPostRaw[],
  models: readonly KnownModel[],
  currentYear: number,
  ask: AskJson = askJSON
): Promise<Map<string, ThreadVerdict> | null> {
  if (!posts.length) return new Map();
  const reply = await ask<{ threads?: RawThread[] }>(buildClassifyPrompt(posts), CLASSIFY_SCHEMA, { system: CLASSIFY_SYSTEM });
  if (!reply || !Array.isArray(reply.threads)) return null;
  const asked = new Set(posts.map((post) => post.id));
  const out = new Map<string, ThreadVerdict>();
  for (const raw of reply.threads) {
    if (typeof raw?.id !== "string" || !asked.has(raw.id) || out.has(raw.id)) continue;
    out.set(raw.id, toVerdict(raw, models, currentYear));
  }
  return out;
}
