import { OSE_LIST_URL, oseResultCount, parseOseList } from "./parse";
import type { WaterStore } from "./store";
import { BOT_USER_AGENT } from "../power/run";
import { isTransientFailure, TransientSourceError, withRetries } from "../../resilience";

export const DAILY_PAGES = 30;
const PAGE_SIZE = 10;

/**
 * The job runs once a day, so a page that fails takes the day with it: on 2026-12-23 OSE dropped the
 * connection twice within five seconds and the run was lost (CAMBIO-URUGUAY-BACKEND-3R). The third
 * and fourth tries come after a pause long enough for a restart on their side.
 */
const OSE_PAUSES_MS = [5_000, 20_000, 60_000];

export async function fetchOsePage(
  page: number,
  { pausesMs = OSE_PAUSES_MS }: { pausesMs?: readonly number[] } = {}
): Promise<string> {
  const url = page ? `${OSE_LIST_URL}?page=${page}` : OSE_LIST_URL;
  return withRetries(async () => {
    const response = await fetch(url, { headers: { "user-agent": BOT_USER_AGENT }, signal: AbortSignal.timeout(30_000) });
    if (response.ok) return await response.text();
    const message = `OSE HTTP ${response.status}`;
    throw response.status >= 500 ? new TransientSourceError(message) : new Error(message);
  }, { pausesMs, retryable: isTransientFailure });
}

/**
 * Reads the newest `pages` list pages (all of them with `pages: "all"`). The first page must parse:
 * an empty first page means OSE changed the layout, and that must fail loudly instead of looking
 * like a month without cuts.
 */
export async function runWaterHarvest({ fetchPage = page => fetchOsePage(page), store, pages = DAILY_PAGES, delayMs = 1000, now = new Date() }: {
  fetchPage?: (page: number) => Promise<string>;
  store: WaterStore;
  pages?: number | "all";
  delayMs?: number;
  now?: Date;
}): Promise<{ pages: number; notices: number; total: number | null }> {
  let limit = pages === "all" ? Infinity : pages;
  let read = 0, stored = 0, total: number | null = null;
  for (let page = 0; page < limit; page++) {
    if (page && delayMs) await new Promise(resolve => setTimeout(resolve, delayMs));
    const html = await fetchPage(page);
    const notices = parseOseList(html);
    read++;
    if (page === 0) {
      total = oseResultCount(html);
      if (!notices.length || total === null) throw new Error("OSE list layout changed: first page has no notices");
      if (pages === "all") limit = Math.ceil(total / PAGE_SIZE);
    }
    if (!notices.length) break;
    await store.upsert(notices, now.toISOString());
    stored += notices.length;
  }
  return { pages: read, notices: stored, total };
}
