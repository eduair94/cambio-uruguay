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
  crawledAt: string | null;
  passages: Array<{ heading: string; text: string }>;
}

const get = async <T>(route: string, params: Record<string, string | number>): Promise<T> =>
  (await axios.get<T>(`${SITE}${route}`, { params, timeout: TIMEOUT_MS })).data;

/** The route takes 200 characters; half an emoji at the cut would not fit in a URL. */
const short = (query: string): string => query.slice(0, 200).replace(/[\uD800-\uDBFF]$/, "");

/** The pages that answer the queries best: the first ones whole after
 *  their matching passages, which a long page has far below the part that fits; the rest by those alone. */
export async function searchSite(queries: readonly string[]): Promise<SitePage[]> {
  const answers = await Promise.all(
    queries.map(query =>
      get<{ content: SearchHit[]; contentAvailable: boolean }>("/api/site/search", { q: short(query), limit: HITS_PER_QUERY })
    )
  );
  // The route answers 200 without its index: that is an outage, not a site without the answer.
  if (answers.some(answer => !answer.contentAvailable)) throw new Error("the site's index is not available");
  const best = new Map<string, SearchHit>();
  for (const hit of answers.flatMap(answer => answer.content)) {
    const seen = best.get(hit.path);
    if (!seen || seen.score < hit.score) best.set(hit.path, hit);
  }
  const hits = [...best.values()].sort((a, b) => b.score - a.score).slice(0, 10);
  return Promise.all(
    hits.map(async (hit, position) => {
      const passages = hit.passages.map(passage => passage.text).join("\n[otra parte de la página]\n");
      const whole =
        position < WHOLE_PAGES
          ? await get<{ text?: string }>("/api/site/page", { path: hit.path }).then(page => page.text, () => null)
          : null;
      return { url: hit.url, title: hit.title, day: hit.crawledAt?.slice(0, 10) ?? null, text: whole ? `${passages}\n[la página desde el principio]\n${whole}` : passages };
    })
  );
}
