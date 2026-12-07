// The dollar the car job falls back to when the rates API does not answer.
//
// `sync_autos.ts` needs a USD/UYU reference to read the adverts priced in pesos, and until
// 2026-11-30 it aborted without one. That morning the rates API stalled for six hours: all seven
// hourly runs between 06:29 and 12:29 UTC and the 07:43 daily sweep ended in «No current USD/UYU
// reference; keeping previous publication», so the directory skipped a whole day of every source
// because of a number that moves well under one per cent a day and that only 1.5 % of the adverts
// use at all.
//
// The last publication carries the rate it was built with. A few days old, it is a far better
// input than no run; older than that, or outside what a dollar has ever cost here, the job still
// stops rather than publish converted prices nobody can vouch for.
import type { PublicCarCatalogMeta } from "./publicTypes";

/** How old the last publication's rate may be and still stand in for today's. */
export const USD_UYU_FALLBACK_MAX_HOURS = 72;
/** Outside this band it is not a peso-dollar rate: a zero, a unit slip, a rate in another currency. */
const PLAUSIBLE = { min: 20, max: 120 };

export function previousUsdUyu(
  meta: Pick<PublicCarCatalogMeta, "usdUyu" | "generatedAt"> | null | undefined,
  now: Date,
  maxHours: number = USD_UYU_FALLBACK_MAX_HOURS,
): { rate: number; at: string } | null {
  if (!meta) return null;
  const rate = Number(meta.usdUyu);
  const at = Date.parse(meta.generatedAt);
  if (!Number.isFinite(rate) || rate < PLAUSIBLE.min || rate > PLAUSIBLE.max) return null;
  if (!Number.isFinite(at)) return null;
  const ageHours = (now.getTime() - at) / 3_600_000;
  // A publication dated in the future is a clock problem, not a fresher rate.
  if (ageHours < 0 || ageHours > maxHours) return null;
  return { rate, at: meta.generatedAt };
}
