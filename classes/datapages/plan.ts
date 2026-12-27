// What a run writes: only the pages whose content changed. PURE, so the rules are tested without a base.
import { createHash } from "crypto";
import type { BuiltDataPage, DataPageDoc } from "./types";

export type StoredDataPage = Pick<DataPageDoc, "path" | "contentHash" | "live">;

export interface DataPagePlan {
  write: DataPageDoc[];
  /** Paths that no longer have enough data: they stop being a page and redirect to their directory. */
  retire: string[];
  unchanged: number;
  live: number;
  /** Set when the run is too thin to be believed: nothing is written. */
  refused: string | null;
}

/** A family of this size that loses 40 % of its pages in one run lost a source, not its market. */
const THIN_RUN_MIN = 10;
const THIN_RUN_SHARE = 0.6;

const hashOf = (value: unknown): string => createHash("sha1").update(JSON.stringify(value)).digest("hex");

export function planDataPages(
  family: string,
  built: readonly BuiltDataPage[],
  stored: readonly StoredDataPage[],
  today: string
): DataPagePlan {
  const before = new Map(stored.map((page) => [page.path, page]));
  const liveBefore = stored.filter((page) => page.live).length;
  const kept = built.filter((page) => page.strength === "publish" || before.get(page.path)?.live);
  if (liveBefore >= THIN_RUN_MIN && kept.length < liveBefore * THIN_RUN_SHARE)
    return {
      write: [],
      retire: [],
      unchanged: 0,
      live: liveBefore,
      refused: `la corrida arma ${kept.length} páginas y hay ${liveBefore} publicadas`,
    };

  const write: DataPageDoc[] = [];
  for (const { strength: _strength, ...page } of kept) {
    const contentHash = hashOf(page);
    const previous = before.get(page.path);
    if (previous?.live && previous.contentHash === contentHash) continue;
    write.push({ ...page, family, live: true, contentHash, changedOn: today });
  }
  const paths = new Set(kept.map((page) => page.path));
  return {
    write,
    retire: stored.filter((page) => page.live && !paths.has(page.path)).map((page) => page.path),
    unchanged: kept.length - write.length,
    live: kept.length,
    refused: null,
  };
}
