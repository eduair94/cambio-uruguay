// A module that arrived but is not the one this build published.
//
// CAMBIO-URUGUAY-BACKEND-Y and -3Y (December 2026): the page is served with 200 and the app dies at
// startup with "The requested module './X.js' does not provide an export named 'y'". Every file of
// the last 26 builds was read on the server and at the edge and none lacks an export, so the wrong
// copy is the one the visitor's browser (or something between it and the site) keeps. Those files are
// `immutable` for a year: reloading reads the same bad copy again, which is why the reports came in
// pairs. Fetching the named file past the cache replaces that copy, and then a reload does work.

const MISSING_EXPORT =
  /requested module\s+['"]([^'"]+)['"]\s+(?:does not|doesn't) provide an export|(?:import|binding name) .{0,120}(?:is )?not found/i

/** Hashed file of this build's assets directory: our own name, nothing the visitor typed. */
export const MODULE_FILE = /^[\w-]{1,60}(?:\.[\w-]{1,40}){0,2}\.js$/

/**
 * The `/_nuxt/` file the browser says lacks an export; `null` when it does not name one of ours
 * (Safari never names it), `undefined` when the error is not about a missing export at all.
 */
export function mismatchedModule(error: unknown, origin: string): string | null | undefined {
  const seen = new Set<object>()
  let current = error
  let found = false
  for (let depth = 0; depth < 8 && current && typeof current === 'object'; depth++) {
    if (seen.has(current)) break
    seen.add(current)
    const { message, cause } = current as { message?: unknown; cause?: unknown }
    const match = typeof message === 'string' ? MISSING_EXPORT.exec(message) : null
    if (match) {
      found = true
      try {
        const url = new URL(match[1] || '', `${origin}/_nuxt/`)
        const file = url.pathname.slice('/_nuxt/'.length)
        if (url.origin === origin && url.pathname.startsWith('/_nuxt/') && MODULE_FILE.test(file))
          return `${url.origin}${url.pathname}`
      } catch {
        // Not a URL: keep looking down the chain.
      }
    }
    current = cause
  }
  return found ? null : undefined
}

export interface ModuleCopy {
  /**
   * `replaced`: the browser held other bytes than the site serves, and now holds the site's.
   * `stuck`: it held other bytes and still gets them. `unavailable`: one of the reads failed.
   */
  copy: 'replaced' | 'same' | 'stuck' | 'unavailable'
  /** Length of the copy the browser was using. */
  length: number
}

/**
 * Compares the browser's copy with the site's and, when they differ, replaces it. Two stores can
 * hold the bad one: the HTTP cache, and the service worker's precache, which answers for these files
 * before the network and ignores the request's cache mode. The query makes both miss.
 */
export async function refreshModule(
  url: string,
  fetcher: typeof fetch = globalThis.fetch,
  stores: CacheStorage | undefined = globalThis.caches
): Promise<ModuleCopy> {
  const signal = typeof AbortSignal?.timeout === 'function' ? AbortSignal.timeout(8000) : undefined
  const read = async (target: string, cache: RequestCache) => {
    const response = await fetcher(target, { cache, signal })
    if (!response.ok) throw new Error('module not served')
    return response.text()
  }
  let length = 0
  try {
    const held = await read(url, 'force-cache')
    length = held.length
    const published = await read(`${url}?fresh=1`, 'no-store')
    if (published === held) return { copy: 'same', length }
    for (const name of (await stores?.keys()) ?? [])
      await (await stores!.open(name)).delete(url, { ignoreSearch: true })
    return { copy: (await read(url, 'reload')) === published ? 'replaced' : 'stuck', length }
  } catch {
    return { copy: 'unavailable', length }
  }
}

const RELOADED_KEY = 'cu-module-reload'

/** One reload per file and tab: a copy that keeps coming back wrong must not loop the page. */
export function mayReloadFor(url: string, storage: () => Storage): boolean {
  try {
    const done: unknown = JSON.parse(storage().getItem(RELOADED_KEY) || '[]')
    if (!Array.isArray(done) || done.includes(url)) return false
    storage().setItem(RELOADED_KEY, JSON.stringify([...done, url]))
    return true
  } catch {
    return false
  }
}

/**
 * Nuxt reloads by itself after a failed route import, without waiting for the repair: that reload
 * reads the same wrong copy, and the one that follows the repair would be the second. This writes
 * the mark `reloadNuxtApp` leaves for a path it has just reloaded, so it skips it. It outlives the
 * two reads of `refreshModule` (8 s together) and the start of the reloaded page.
 */
export function holdNuxtReload(path: string, storage: () => Storage, now = Date.now()) {
  try {
    storage().setItem('nuxt:reload', JSON.stringify({ path, expires: now + 20_000 }))
  } catch {
    // Without storage there is no reload of ours either (`mayReloadFor`).
  }
}

/** One check per file and page load, shared by the recovery and the error report. */
export function createModuleRepair(refresh: typeof refreshModule = refreshModule) {
  const checks = new Map<string, Promise<ModuleCopy>>()
  return (url: string) => {
    const pending = checks.get(url) ?? refresh(url)
    checks.set(url, pending)
    return pending
  }
}

export const repairModule = createModuleRepair()
