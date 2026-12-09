// The pure half of the TikTok demand queue: what Claude is asked, how its answer is read, how
// topics become queue rows. No I/O here (refresh.ts does it), so every rule is testable.
import { topicList } from "../gaps/topics";
import type {
  DemandClaimRef,
  DemandVerdict,
  TiktokDemandItem,
  TiktokDemandVideo,
  TopicClaim,
  VideoAnalysis,
  VideoTopic,
} from "./types";

/** Bump to re-read every video with a new prompt. */
export const ANALYSIS_VERSION = 1;
const TRANSCRIPT_CHARS = 6_000;
const MAX_TOPICS = 3;
const MAX_CLAIMS = 3;

/** Same thresholds as reading coverageOf() by hand on the search-demand queue. */
export const COVERED_AT = 0.75;
export const PARTIAL_AT = 0.4;

const clean = (value: unknown, max: number): string =>
  typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";

export const EXTRACTION_SYSTEM = `Leés videos de TikTok de cuentas uruguayas para cambio-uruguay.com, un sitio uruguayo de dinero, precios, compras, trámites y vivienda que vive del tráfico de Google.

Temáticas del sitio:
${topicList()}

Para cada video decís si toca el bolsillo o los trámites de un uruguayo (relevant) y, si lo toca, hasta ${MAX_TOPICS} temas. Cada tema:
- label: el asunto en las palabras de la gente, 8 palabras como mucho.
- question: cómo lo buscaría un uruguayo en Google, 12 palabras como mucho, sin signos de pregunta.
- claims: hasta ${MAX_CLAIMS} afirmaciones con cifras o reglas concretas que el video dice, cada una con el segundo si la transcripción lo marca ([m:ss]); si no, second null.

Noticias policiales, deportes, espectáculos o política sin efecto en el bolsillo: relevant false y topics vacío. No inventes cifras: sólo lo que el video dice.`;

export const EXTRACTION_SCHEMA = {
  type: "object",
  properties: {
    relevant: { type: "boolean" },
    topics: {
      type: "array",
      items: {
        type: "object",
        properties: {
          label: { type: "string" },
          question: { type: "string" },
          claims: {
            type: "array",
            items: {
              type: "object",
              properties: { text: { type: "string" }, second: { type: ["integer", "null"] } },
              required: ["text", "second"],
              additionalProperties: false,
            },
          },
        },
        required: ["label", "question", "claims"],
        additionalProperties: false,
      },
    },
  },
  required: ["relevant", "topics"],
  additionalProperties: false,
} as const;

export function extractionPrompt(video: TiktokDemandVideo): string {
  const transcript = video.transcript?.text ? video.transcript.text.slice(0, TRANSCRIPT_CHARS) : "(sin transcripción)";
  return [
    `Cuenta: @${video.handle}`,
    `Texto del video: ${clean(video.caption, 1_000) || "(vacío)"}`,
    video.hashtags.length ? `Hashtags: ${video.hashtags.slice(0, 15).join(", ")}` : "",
    video.suggestedSearches.length ? `Búsquedas que TikTok sugiere: ${video.suggestedSearches.slice(0, 10).join(" | ")}` : "",
    `Transcripción:\n${transcript}`,
  ]
    .filter(Boolean)
    .join("\n");
}

/** Claude's answer → a stored analysis; anything malformed reads as "not relevant". */
export function normalizeExtraction(raw: unknown, now: Date): VideoAnalysis {
  const value = (raw ?? {}) as { relevant?: unknown; topics?: unknown };
  const topics: VideoTopic[] = [];
  for (const entry of Array.isArray(value.topics) ? value.topics : []) {
    const topic = entry as { label?: unknown; question?: unknown; claims?: unknown };
    const label = clean(topic.label, 80);
    const question = clean(topic.question, 120).replace(/[¿?]/g, "").trim();
    if (!label || !question) continue;
    const claims: TopicClaim[] = [];
    for (const c of Array.isArray(topic.claims) ? topic.claims : []) {
      const claim = c as { text?: unknown; second?: unknown };
      const text = clean(claim.text, 240);
      if (!text) continue;
      const second = typeof claim.second === "number" && Number.isFinite(claim.second) && claim.second >= 0 ? Math.floor(claim.second) : null;
      claims.push({ text, second });
      if (claims.length >= MAX_CLAIMS) break;
    }
    topics.push({ label, question, claims });
    if (topics.length >= MAX_TOPICS) break;
  }
  const relevant = value.relevant === true && topics.length > 0;
  return { version: ANALYSIS_VERSION, relevant, topics: relevant ? topics : [], analyzedAt: now };
}

/** One topic of one video, numbered for the clustering call. */
export interface TopicRef {
  ref: number;
  video: TiktokDemandVideo;
  topic: VideoTopic;
}

export function topicRefs(videos: TiktokDemandVideo[]): TopicRef[] {
  const refs: TopicRef[] = [];
  for (const video of videos) {
    if (!video.analysis?.relevant) continue;
    for (const topic of video.analysis.topics) refs.push({ ref: refs.length, video, topic });
  }
  return refs;
}

export const CLUSTER_SYSTEM = `Agrupás temas que salieron de videos de TikTok uruguayos. Juntá en un grupo los que tratan EL MISMO asunto (misma pregunta de fondo), aunque estén escritos distinto; no juntes asuntos vecinos ("aguinaldo" y "salario vacacional" van separados). Para cada grupo: label (el asunto, 8 palabras como mucho), query (cómo lo buscaría un uruguayo en Google, 12 palabras como mucho, sin signos de pregunta) y members (los números de los temas). Cada número va en un solo grupo.`;

export const CLUSTER_SCHEMA = {
  type: "object",
  properties: {
    groups: {
      type: "array",
      items: {
        type: "object",
        properties: {
          label: { type: "string" },
          query: { type: "string" },
          members: { type: "array", items: { type: "integer" } },
        },
        required: ["label", "query", "members"],
        additionalProperties: false,
      },
    },
  },
  required: ["groups"],
  additionalProperties: false,
} as const;

export const clusterPrompt = (refs: TopicRef[]): string =>
  refs.map(r => `${r.ref}. ${r.topic.label} — ${r.topic.question}`).join("\n");

export interface TopicCluster {
  label: string;
  query: string;
  members: number[];
}

/**
 * Claude's groups → clusters where every topic appears exactly once. A number it repeats stays in
 * the first group, an unknown one is dropped, and a topic it forgot becomes its own group: a lost
 * topic would be demand the queue silently never shows.
 */
export function normalizeClusters(raw: unknown, refs: TopicRef[]): TopicCluster[] {
  const groups = Array.isArray((raw as { groups?: unknown } | null)?.groups) ? (raw as { groups: unknown[] }).groups : [];
  const taken = new Set<number>();
  const clusters: TopicCluster[] = [];
  for (const entry of groups) {
    const group = entry as { label?: unknown; query?: unknown; members?: unknown };
    const members: number[] = [];
    for (const m of Array.isArray(group.members) ? group.members : []) {
      if (!Number.isInteger(m) || m < 0 || m >= refs.length || taken.has(m)) continue;
      taken.add(m);
      members.push(m);
    }
    if (!members.length) continue;
    const first = refs[members[0]!]!.topic;
    clusters.push({
      label: clean(group.label, 80) || first.label,
      query: clean(group.query, 120).replace(/[¿?]/g, "").trim() || first.question,
      members,
    });
  }
  for (const r of refs) {
    if (!taken.has(r.ref)) clusters.push({ label: r.topic.label, query: r.topic.question, members: [r.ref] });
  }
  return clusters;
}

export function verdictFor(coverage: number): DemandVerdict {
  if (coverage >= COVERED_AT) return "cubierto";
  return coverage >= PARTIAL_AT ? "integrar" : "nueva";
}

export interface CoverageHit {
  coverage: number;
  bestPath: string | null;
}

const log = (n: number | null): number => Math.log10(1 + Math.max(0, n ?? 0));

/**
 * Demand of a group: reach (log plays), what people kept (saves weigh double: a save is "I will need
 * this"), and how many accounts talk about it. Multiplied by what the site is missing, so a topic we
 * already cover sinks however loud it is.
 */
export function buildItem(cluster: TopicCluster, refs: TopicRef[], hit: CoverageHit): TiktokDemandItem {
  const members = cluster.members.map(m => refs[m]!);
  const videos = [...new Map(members.map(m => [m.video.videoId, m.video])).values()].sort(
    (a, b) => (b.plays ?? 0) - (a.plays ?? 0),
  );
  const channels = [...new Set(videos.map(v => v.handle))];
  const plays = videos.reduce((sum, v) => sum + (v.plays ?? 0), 0);
  const saves = videos.reduce((sum, v) => sum + (v.saves ?? 0), 0);
  const demand = videos.reduce((sum, v) => sum + log(v.plays) + 2 * log(v.saves), 0) * (1 + 0.5 * (channels.length - 1));
  const claims: DemandClaimRef[] = [];
  for (const m of members) {
    for (const claim of m.topic.claims) {
      if (claims.length < 5) claims.push({ text: claim.text, url: m.video.url, second: claim.second });
    }
  }
  return {
    label: cluster.label,
    query: cluster.query,
    verdict: verdictFor(hit.coverage),
    coverage: hit.coverage,
    bestPath: hit.bestPath,
    score: Number((demand * (1 - hit.coverage)).toFixed(3)),
    plays,
    saves,
    channels,
    videos: videos.slice(0, 6).map(v => ({
      url: v.url,
      handle: v.handle,
      caption: clean(v.caption, 140),
      plays: v.plays,
      saves: v.saves,
      publishedAt: new Date(v.createTime * 1000).toISOString().slice(0, 10),
    })),
    questions: [...new Set(members.map(m => m.topic.question))].slice(0, 5),
    searches: [...new Set(videos.flatMap(v => v.suggestedSearches))].slice(0, 8),
    claims,
  };
}

/** Rows worth a person's time first: uncovered and loud. Covered topics stay, at the bottom. */
export function rankItems(items: TiktokDemandItem[], max = 40): TiktokDemandItem[] {
  const order: Record<DemandVerdict, number> = { nueva: 0, integrar: 1, cubierto: 2 };
  return [...items].sort((a, b) => order[a.verdict] - order[b.verdict] || b.score - a.score || b.plays - a.plays).slice(0, max);
}
