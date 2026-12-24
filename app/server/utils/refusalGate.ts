/**
 * Decides when a refusal the server makes on purpose stops being normal.
 *
 * The rentals directory refuses a build it could not finish in time (`RENTAL_MEMO_BUSY`, a 503 the
 * page retries). One client asking for a dozen uncached pages in half a minute triggers it, and that
 * is the guard doing its job: every event of CAMBIO-URUGUAY-BACKEND-1V was the same daily burst of
 * 27 seconds. A directory that keeps refusing for ten minutes is an outage and must be reported.
 */
export interface RefusalGateOptions {
  /** Refusals older than this no longer count. */
  windowMs?: number
  /** Minutes of the window, not refusals, that must have had one: a burst fits in one or two. */
  minutes?: number
  /** After a report, silence for this long. */
  quietMs?: number
}

const MINUTE = 60_000

export function createRefusalGate({
  windowMs = 10 * MINUTE,
  minutes = 5,
  quietMs = 60 * MINUTE,
}: RefusalGateOptions = {}) {
  const seen = new Set<number>()
  let quietUntil = 0
  /** Records one refusal; true when it is time to report that they do not stop. */
  return (now: number = Date.now()): boolean => {
    for (const minute of seen) if (minute * MINUTE <= now - windowMs) seen.delete(minute)
    seen.add(Math.floor(now / MINUTE))
    if (seen.size < minutes || now < quietUntil) return false
    quietUntil = now + quietMs
    return true
  }
}
