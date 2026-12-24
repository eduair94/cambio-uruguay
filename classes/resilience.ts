const pause = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

/** Runs `task`, and again after each pause while it fails with something a repeat can fix. */
export async function withRetries<T>(
  task: () => Promise<T>,
  { pausesMs, retryable, sleep = pause }: {
    pausesMs: readonly number[];
    retryable: (error: unknown) => boolean;
    sleep?: (ms: number) => Promise<void>;
  }
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await task();
    } catch (error) {
      if (attempt >= pausesMs.length || !retryable(error)) throw error;
      await sleep(pausesMs[attempt]!);
    }
  }
}

/** The source failed for good, but not in a way that says the request itself is wrong. */
export class TransientSourceError extends Error {}

/** A timeout, a dropped connection or a 5xx. A 4xx, a bad body or a changed layout is not. */
export function isTransientFailure(error: unknown): boolean {
  if (error instanceof TransientSourceError) return true;
  const name = (error as { name?: unknown } | null)?.name;
  return name === "TimeoutError" || name === "AbortError" || error instanceof TypeError;
}

/**
 * Whether the last good reading still covers for a run that failed. A periodic job whose source
 * hiccups once has lost nothing a reader can see: it warns, and only fails (exit 1, a Sentry issue)
 * when the data it left behind is older than the window. A source that stays down always gets there.
 */
export function lastGoodIsRecent(at: string | null | undefined, windowMs: number, now: Date = new Date()): boolean {
  const time = Date.parse(at || "");
  if (!Number.isFinite(time)) return false;
  const age = now.getTime() - time;
  return age >= -10 * 60_000 && age <= windowMs;
}
