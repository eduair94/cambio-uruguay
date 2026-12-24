// What the site already says, through the same public search the assistants use.
import axios from "axios";
import { SITE } from "./check";
import type { SitePage } from "./types";

const TIMEOUT_MS = 20_000;
const HITS_PER_QUERY = 6;
const WHOLE_PAGES = 3;

interface SearchHit {
  url: string;
  title: string;
  path: string;
  score: number;
  passages: Array<{ heading: string; text: string }>;
}

const get = async <T>(route: string, params: Record<string, string | number>): Promise<T> =>
  (await axios.get<T>(`${SITE}${route}`, { params, timeout: TIMEOUT_MS })).data;

/** The pages that answer the queries best: the first ones whole, the rest by their matching passages. */
export async function searchSite(queries: readonly string[]): Promise<SitePage[]> {
  const answers = await Promise.all(
    queries.map(q => get<{ content: SearchHit[] }>("/api/site/search", { q: q.slice(0, 200), limit: HITS_PER_QUERY }))
  );
  const best = new Map<string, SearchHit>();
  for (const hit of answers.flatMap(answer => answer.content)) {
    const seen = best.get(hit.path);
    if (!seen || seen.score < hit.score) best.set(hit.path, hit);
  }
  const hits = [...best.values()].sort((a, b) => b.score - a.score).slice(0, 10);
  return Promise.all(
    hits.map(async (hit, position) => {
      const passages = hit.passages.map(passage => passage.text).join("\n");
      const whole =
        position < WHOLE_PAGES
          ? await get<{ text?: string }>("/api/site/page", { path: hit.path }).then(page => page.text, () => null)
          : null;
      return { url: hit.url, title: hit.title, text: whole ? `${whole}\n${passages}` : passages };
    })
  );
}
