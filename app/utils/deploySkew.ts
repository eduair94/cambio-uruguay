// Two ways a deploy broke pages that were already in flight, and the build options that close them.
//
// A deploy keeps the previous generation of files beside the new one on purpose
// (scripts/retain-client-assets.sh and scripts/retain-server-chunks.sh), so whoever still runs the
// old code can finish what it started. Neither copy did its job, for two different reasons.
//
// 1. Browser. Nitro serves `/_nuxt/` from the asset list it bakes into the server bundle at build
//    time, and answers 404 for anything under that prefix that is not on the list, BEFORE any route
//    runs. The files retain-client-assets.sh copied in were on disk and never on the list, so a tab
//    opened before the deploy got a 404 for every lazy chunk it had not loaded yet: "JavaScript chunk
//    failed to load" (Sentry CAMBIO-URUGUAY-BACKEND-R, asset_status 404, 3 minutes after the swap on
//    2026-11-30). Measured on production the same day: 26,206 .js files in `.output/public/_nuxt`,
//    921 on the baked list, and every one of the others answered 404. The fix marks that public
//    asset directory `fallthrough`, so a miss reaches `server/routes/_nuxt/[...path].ts`, which
//    serves the retained file from disk. (`server/routes/_nuxt/builds/meta/[id].json.get.ts`, from
//    July, had never been reachable either: same 404, same cause.)
//
// 2. Server. Nitro names its server chunks after the route or module, without a content hash:
//    `chunks/routes/api/life-plan-rates.get.mjs`, `chunks/_/Favorite.mjs`, `chunks/nitro/nitro.mjs`.
//    After the swap, a worker of the previous build that loads such a chunk for the first time gets
//    the NEW file, whose imports name exports of the new `nitro.mjs` (`dQ as projectLifePlanRates`)
//    but resolve to the old `nitro.mjs` that worker already has in memory, where `dQ` is a different
//    function. Sentry CAMBIO-URUGUAY-BACKEND-2C: "Value is not a function" on /api/life-plan-rates,
//    release 10304e77, 11 s after the 05:59:48 swap to 082a8ec3 on 2026-11-30. With the hash in the
//    name, the old worker imports its own (retained) file and the two generations never mix.

/** Matches the content hash this module appends to every server chunk name. */
export const SERVER_CHUNK_HASH = /-[\w-]{8}(?=\.mjs$)/

/**
 * Nitro's chunk name with Rollup's content hash before the extension:
 * `chunks/routes/api/x.get.mjs` → `chunks/routes/api/x.get-[hash].mjs`.
 * Rollup fills `[hash]` from the chunk's final content, which includes the names it imports, so a
 * chunk changes name whenever the exports it binds to are renamed.
 */
export function withContentHash(fileName: string): string {
  if (fileName.includes('[hash]')) return fileName
  return fileName.endsWith('.mjs')
    ? `${fileName.slice(0, -'.mjs'.length)}-[hash].mjs`
    : `${fileName}-[hash]`
}

type ChunkFileNames = string | ((chunk: never) => string)

/** Wraps Rollup's `output.chunkFileNames` (Nitro sets a function) so every name carries the hash. */
export function hashedChunkFileNames(original: ChunkFileNames | undefined): ChunkFileNames {
  if (typeof original === 'function') {
    return ((chunk: never) => withContentHash(original(chunk))) as ChunkFileNames
  }
  return withContentHash(original || '[name].mjs')
}

interface PublicAssetDir {
  baseURL?: string
  fallthrough?: boolean
}

/**
 * Lets a miss under the build assets prefix reach the server routes instead of Nitro's 404.
 * Returns how many directories it changed, so the caller can fail loudly if Nuxt renames the prefix.
 */
export function letBuildAssetsFallThrough(
  publicAssets: PublicAssetDir[] | undefined,
  buildAssetsDir = '/_nuxt/'
): number {
  const prefix = buildAssetsDir.replace(/\/+$/, '')
  let changed = 0
  for (const asset of publicAssets || []) {
    if ((asset.baseURL || '').replace(/\/+$/, '') !== prefix) continue
    asset.fallthrough = true
    changed += 1
  }
  return changed
}
