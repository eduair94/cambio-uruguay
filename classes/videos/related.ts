// Which site page a TikTok is about, using the site's own lexical index — no embeddings, no model.
//
// The same two-step the search-demand queue settled on (classes/demand/coverage.ts): the retriever
// FINDS the candidate pages, and `coverageOf` decides whether one is close enough, by word overlap
// against the page's title and address. The retriever's own score cannot decide that (it is a rank
// fusion, ~0.02 for the best hit whatever the hit is).
//
// Precision over recall: a card with no link loses nothing, a card that sends a clip about tolls to
// the page about mortgages teaches the reader to ignore the link. So the page must NAME the topic in
// its address (`coverageOf` caps a title-only match at 0.5 and the bar is above that), and the
// pages that answer nothing (the blog, the news, this very page) are out — `linkablePage`, the list
// the Reddit bot already keeps for exactly this reason.
import { coverageOf, words } from "../demand/coverage";
import { SiteRetriever } from "../rag/retrieve";
import { loadIndex } from "../rag/store";
import { linkablePage } from "../redditbot/linkable";
import type { VideoRelatedPage } from "./types";

/** Above `coverageOf`'s 0.5 title-only cap: the page's address has to name the topic. */
export const RELATED_MIN_COVERAGE = 0.6;
/**
 * Only the retriever's first three linkable hits compete. Measured on @somosuruguay_ (2026-12-09):
 * when the right page exists it is first ("peajes" → /peajes-uruguay, "asignación familiar" →
 * /asignacion-familiar-uruguay); what sits fourth and below is the index guessing.
 */
const CANDIDATES = 3;

/**
 * 0..1 — how much of the page's ADDRESS the title names, singular/plural folded.
 *
 * `coverageOf` asks the opposite question (how much of the query the page covers) and was written
 * for four-word search queries. A TikTok title is a sentence: "Cambiaron las tarifas de los peajes
 * en Uruguay" scores 1/3 there against /peajes-uruguay, which is exactly the page. Asked this way
 * round it scores 1/1, while "carne vacuna" against /precio/carne-picada-vacuna-hasta-20-de-grasa
 * stays at 2/5 and "café" against /descuentos-con-tarjeta-uruguay/marca/cafe-martinez at 1/5.
 */
export function pathCoverage(title: string, path: string): number {
  const inPath = words(path.replace(/[-_/]+/g, " "));
  if (!inPath.length) return 0;
  const said = words(title);
  const same = (a: string, b: string): boolean =>
    a === b || (a.length >= 4 && b.startsWith(a)) || (b.length >= 4 && a.startsWith(b));
  const named = inPath.filter(word => said.some(other => same(word, other))).length;
  return Number((named / inPath.length).toFixed(4));
}

export interface Retriever {
  rankWithVector(query: string, vector: null, limit: number): ReadonlyArray<{ path: string; title: string }>;
}

/** The closest linkable page for one title, or null. Pure given the retriever. */
export function relatedPageFor(retriever: Retriever, title: string): VideoRelatedPage | null {
  let best: VideoRelatedPage | null = null;
  const hits = retriever.rankWithVector(title, null, CANDIDATES * 3).filter(hit => linkablePage(hit.path)).slice(0, CANDIDATES);
  for (const hit of hits) {
    const coverage = Math.max(coverageOf(title, hit), pathCoverage(title, hit.path) >= 0.5 ? pathCoverage(title, hit.path) : 0);
    if (coverage >= RELATED_MIN_COVERAGE && (!best || coverage > best.coverage)) {
      best = { path: hit.path, title: hit.title, coverage };
    }
  }
  return best;
}

/**
 * A `relate` function that loads the index on first use only: an hour with no new TikTok video
 * never reads the ~25 MB of chunks. An index that fails to load relates nothing for this run and
 * the videos are retried next hour (they stay `undefined`, not `null`).
 */
export function lazyRelate(load: () => Promise<Retriever | null> = defaultRetriever): (title: string) => Promise<VideoRelatedPage | null | undefined> {
  let retriever: Promise<Retriever | null> | null = null;
  return async title => {
    retriever ??= load().catch(error => {
      console.warn(`[videos] índice del sitio no cargó: ${(error as Error).message}`);
      return null;
    });
    const ready = await retriever;
    return ready ? relatedPageFor(ready, title) : undefined;
  };
}

async function defaultRetriever(): Promise<Retriever | null> {
  const chunks = await loadIndex();
  return chunks.length ? new SiteRetriever(chunks) : null;
}
