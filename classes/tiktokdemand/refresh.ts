// The I/O half of the TikTok demand queue: read the stored videos, analyze what is new, group,
// check coverage against the site's own index, save. Rules live in analyze.ts.
import { askJSON } from "../llm";
import { coverageOf } from "../demand/coverage";
import { TiktokDemandMetaModel } from "../models/TiktokDemandMeta";
import { TiktokDemandQueueModel } from "../models/TiktokDemandQueue";
import { TiktokDemandVideoModel } from "../models/TiktokDemandVideo";
import { SiteRetriever } from "../rag/retrieve";
import { loadIndex } from "../rag/store";
import {
  ANALYSIS_VERSION,
  buildItem,
  CLUSTER_SCHEMA,
  CLUSTER_SYSTEM,
  clusterPrompt,
  EXTRACTION_SCHEMA,
  EXTRACTION_SYSTEM,
  extractionPrompt,
  normalizeClusters,
  normalizeExtraction,
  rankItems,
  topicRefs,
  type CoverageHit,
  type TopicCluster,
} from "./analyze";
import type { TiktokDemandQueue, TiktokDemandVideo } from "./types";

export const TIKTOK_DEMAND_KEY = "tiktok_demand";
export const WINDOW_DAYS = 45;
/** Videos analyzed per run: a first run reads every stored video, later ones only the new. */
export const ANALYZE_BUDGET = 150;
const COVERAGE_HITS = 5;
/** One clustering call; past this the oldest topics wait for the next run. */
const MAX_CLUSTER_TOPICS = 400;

export interface RefreshOptions {
  reanalyze?: boolean;
  budget?: number;
  /** Analyze in memory only: `analysis` is not written back. */
  dryRun?: boolean;
  now?: Date;
  log?: (line: string) => void;
}

/** coverageOf() over the five pages the lexical half of the index finds, best one wins (refresh.ts of search-demand). */
export function coverageWith(retriever: SiteRetriever | null, cluster: TopicCluster): CoverageHit {
  let best: CoverageHit = { coverage: 0, bestPath: null };
  if (!retriever) return best;
  for (const text of [cluster.query, cluster.label]) {
    for (const hit of retriever.rankWithVector(text, null, COVERAGE_HITS)) {
      const coverage = coverageOf(text, hit);
      if (coverage > best.coverage) best = { coverage, bestPath: hit.path };
    }
  }
  return best;
}

export async function refreshTiktokDemand(options: RefreshOptions = {}): Promise<TiktokDemandQueue> {
  const now = options.now ?? new Date();
  const log = options.log ?? (() => {});
  const since = Math.floor(now.getTime() / 1000) - WINDOW_DAYS * 86_400;
  const videos = await TiktokDemandVideoModel.find({ createTime: { $gte: since } })
    .sort({ createTime: -1 })
    .lean<TiktokDemandVideo[]>();

  const pending = videos.filter(v => options.reanalyze || v.analysis?.version !== ANALYSIS_VERSION);
  const budget = Math.min(pending.length, options.budget ?? ANALYZE_BUDGET);
  let analyzed = 0;
  for (const video of pending.slice(0, budget)) {
    const raw = await askJSON<unknown>(extractionPrompt(video), EXTRACTION_SCHEMA, {
      system: EXTRACTION_SYSTEM,
      maxOutputTokens: 1_200,
    });
    // No answer (every provider down) is not "irrelevant": leave it for the next run.
    if (raw === null) continue;
    const analysis = normalizeExtraction(raw, now);
    if (!options.dryRun) await TiktokDemandVideoModel.updateOne({ videoId: video.videoId }, { $set: { analysis } });
    video.analysis = analysis;
    analyzed++;
  }
  log(`${analyzed} de ${pending.length} videos pendientes analizados (tope ${budget})`);

  const refs = topicRefs(videos).slice(0, MAX_CLUSTER_TOPICS);
  let clusters: TopicCluster[] = [];
  if (refs.length) {
    const raw = await askJSON<unknown>(clusterPrompt(refs), CLUSTER_SCHEMA, {
      system: CLUSTER_SYSTEM,
      maxOutputTokens: 8_000,
      timeoutMs: 180_000,
    });
    clusters = normalizeClusters(raw, refs);
  }

  const chunks = clusters.length ? await loadIndex() : [];
  const retriever = chunks.length ? new SiteRetriever(chunks) : null;
  const items = rankItems(clusters.map(cluster => buildItem(cluster, refs, coverageWith(retriever, cluster))));
  log(`${refs.length} temas en ${clusters.length} grupos; índice propio de ${chunks.length} fragmentos`);

  const collector = await TiktokDemandMetaModel.findOne({ key: "collector" }).lean();
  return {
    key: TIKTOK_DEMAND_KEY,
    asOf: now.toISOString().slice(0, 10),
    windowDays: WINDOW_DAYS,
    videos: videos.length,
    analyzed: videos.filter(v => v.analysis?.version === ANALYSIS_VERSION).length,
    relevant: videos.filter(v => v.analysis?.relevant).length,
    collectorLastRunAt: collector?.lastRunAt ?? null,
    items,
  };
}

/** True when writing this would replace a queue with rows by an empty one (collector or LLM down). */
export async function tiktokQueueWouldRegress(next: TiktokDemandQueue): Promise<boolean> {
  if (next.items.length) return false;
  const previous = await TiktokDemandQueueModel.findOne({ key: TIKTOK_DEMAND_KEY }).select({ items: 1 }).lean();
  return !!previous && Array.isArray(previous.items) && previous.items.length > 0;
}

export async function saveTiktokDemand(queue: TiktokDemandQueue): Promise<void> {
  await TiktokDemandQueueModel.updateOne({ key: TIKTOK_DEMAND_KEY }, { $set: queue }, { upsert: true });
}
