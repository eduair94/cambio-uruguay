import { ECSE_DEPARTMENT_URL, ECSE_URBAN_URL, parseEcseRows, type EcseSample } from "./ecse";
import { foldSample, montevideoDay } from "./ledger";
import type { PowerStore } from "./store";
import { isTransientFailure, lastGoodIsRecent, TransientSourceError, withRetries } from "../../resilience";

export const POWER_RETENTION_DAYS = 400;
export const BOT_USER_AGENT = "CambioUruguayBot/1.0 (+https://cambio-uruguay.com/barrios-alquileres-uruguay)";

/** ECSE answers `Accept: application/json` with the JSON array encoded AGAIN as a JSON string. */
export function decodeEcseBody(text: string): unknown {
  const value = JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);
  return typeof value === "string" ? JSON.parse(value) : value;
}

async function fetchEcseOnce(url: string): Promise<unknown> {
  const response = await fetch(url, { headers: { "user-agent": BOT_USER_AGENT, accept: "application/json" }, signal: AbortSignal.timeout(20_000) });
  if (!response.ok) {
    const message = `ECSE HTTP ${response.status}`;
    throw response.status >= 500 ? new TransientSourceError(message) : new Error(message);
  }
  return decodeEcseBody(await response.text());
}

/**
 * ECSE times out now and then (2 of ~144 polls on 2026-11-23, CAMBIO-URUGUAY-BACKEND-1Y), and a
 * missed poll is a 20-minute gap the ledger can only credit 10 minutes of. Two retries fit inside the
 * job's 4-minute deadline even when all six requests of a run time out (6 × 20 s + 2 × 25 s).
 */
const ECSE_PAUSES_MS = [5_000, 20_000];

/**
 * UTE's service still drops a poll now and then, and once in a while sends a body that does not hold
 * together. Below an hour without a good snapshot nothing published changes (the zones need 85 % of
 * the day covered), so the run warns; past it the ledger is going blind and the job must fail.
 */
export const POWER_LAST_GOOD_MS = 60 * 60_000;

export async function missedPollIsTolerable(store: PowerStore, now: Date = new Date()): Promise<boolean> {
  return lastGoodIsRecent((await store.readState())?.observedAt, POWER_LAST_GOOD_MS, now);
}

export async function fetchEcseJson(
  url: string,
  { once = fetchEcseOnce, pausesMs = ECSE_PAUSES_MS }: { once?: (url: string) => Promise<unknown>; pausesMs?: readonly number[] } = {}
): Promise<unknown> {
  return withRetries(() => once(url), { pausesMs, retryable: isTransientFailure });
}

/**
 * One poll: both ECSE scopes, validated, folded into the ledger. The state is written BEFORE the
 * increments on purpose: a crash in between loses one interval instead of counting it twice.
 */
export async function runPowerSample({ fetchJson = (url: string) => fetchEcseJson(url), store, now = new Date() }: {
  fetchJson?: (url: string) => Promise<unknown>;
  store: PowerStore;
  now?: Date;
}): Promise<{ observedAt: string; written: number; skipped: boolean; pruned: number }> {
  const urban = parseEcseRows(await fetchJson(ECSE_URBAN_URL), "urban");
  const departments = parseEcseRows(await fetchJson(ECSE_DEPARTMENT_URL), "department");
  const sample: EcseSample = {
    observedAt: urban.observedAt > departments.observedAt ? urban.observedAt : departments.observedAt,
    zones: [...urban.zones, ...departments.zones],
  };
  if (Date.parse(sample.observedAt) > now.getTime() + 10 * 60_000) throw new Error("ECSE timestamp is in the future");
  const previous = await store.readState();
  if (previous && sample.observedAt <= previous.observedAt)
    return { observedAt: sample.observedAt, written: 0, skipped: true, pruned: 0 };
  const { state, increments } = foldSample(previous, sample);
  await store.writeState(state);
  await store.addIncrements(increments);
  let pruned = 0;
  if (!previous || montevideoDay(previous.observedAt) !== montevideoDay(sample.observedAt)) {
    const cutoff = new Date(Date.parse(sample.observedAt) - POWER_RETENTION_DAYS * 86_400_000).toISOString();
    pruned = await store.prune(montevideoDay(cutoff));
  }
  return { observedAt: sample.observedAt, written: increments.length, skipped: false, pruned };
}
