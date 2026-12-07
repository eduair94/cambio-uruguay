/**
 * One in-memory value that is expensive to build and cheap to serve a little old.
 *
 * - Fresh (same `signature`, younger than `freshMs`): answered from memory.
 * - Stale (older, or built for another signature) but younger than `staleMs`: answered from memory
 *   at once while ONE rebuild runs in the background. A visitor never waits for a rebuild that the
 *   previous answer can stand in for.
 * - Nothing usable: the caller waits for the build, and its failure is the caller's.
 *
 * Every caller that arrives during a build shares it (single flight). A background rebuild that
 * fails keeps the previous value and is retried by the next request.
 *
 * Written for the rental budget catalogue (server/utils/rentalBudget.ts), measured on production
 * on 2026-12-07: a rebuild took 11.6–12.9 s and the value was dropped after 60 s, so on a page
 * with a visit every few minutes nearly every visitor paid the rebuild.
 *
 * Memory: the previous value stays referenced while its replacement is built. That is no more
 * than a plain TTL cache that keeps its expired entry until the new one lands.
 */
export interface StaleWhileRefreshOptions {
  freshMs: number
  staleMs: number
  now?: () => number
  /** Told about a background rebuild that failed (the previous value keeps being served). */
  onRefreshError?: (error: unknown) => void
}

export function createStaleWhileRefresh<T>(options: StaleWhileRefreshOptions) {
  const now = options.now ?? Date.now
  let cached: { signature: string; loadedAt: number; value: T } | null = null
  let loading: Promise<T> | null = null

  function rebuild(signature: string, build: () => Promise<T>): Promise<T> {
    if (loading) return loading
    const run = build().then(value => {
      cached = { signature, loadedAt: now(), value }
      return value
    })
    loading = run
    const settle = () => {
      if (loading === run) loading = null
    }
    run.then(settle, settle)
    return run
  }

  return function get(signature: string, build: () => Promise<T>): Promise<T> {
    const age = cached ? now() - cached.loadedAt : Infinity
    if (cached && cached.signature === signature && age < options.freshMs)
      return Promise.resolve(cached.value)
    const run = rebuild(signature, build)
    if (cached && age < options.staleMs) {
      run.catch(error => options.onRefreshError?.(error))
      return Promise.resolve(cached.value)
    }
    return run
  }
}
