// Serving the client files a previous deploy left in `.output/public/_nuxt` (utils/deploySkew.ts
// explains why Nitro's own static handler cannot). Only what a browser asks a build for: hashed
// file names under the build assets directory, with an extension from the list below.
import { dirname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const CONTENT_TYPES: Readonly<Record<string, string>> = Object.freeze({
  js: 'text/javascript; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  json: 'application/json; charset=utf-8',
  map: 'application/json; charset=utf-8',
  woff2: 'font/woff2',
  woff: 'font/woff',
  ttf: 'font/ttf',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  avif: 'image/avif',
  gif: 'image/gif',
  ico: 'image/x-icon',
  wasm: 'application/wasm',
})

// No leading dot (no `..`, no dotfiles), no separators or encodings inside a segment.
const SEGMENT = /^\w[\w.-]{0,159}$/
const MAX_SEGMENTS = 4

/** The content type for a retained asset, or null when it is not a kind of file builds emit. */
export function retainedAssetContentType(relativePath: string): string | null {
  const extension = /\.([a-z0-9]{1,5})$/i.exec(relativePath)?.[1]?.toLowerCase()
  return (extension && CONTENT_TYPES[extension]) || null
}

/**
 * The absolute path of `relativePath` inside `assetsDir`, or null when the request is not a plain
 * build file name (traversal, dotfiles, an unknown extension, too deep).
 */
export function resolveRetainedAsset(assetsDir: string, relativePath: string): string | null {
  if (!relativePath || relativePath.length > 400) return null
  const segments = relativePath.split('/')
  if (segments.length > MAX_SEGMENTS) return null
  if (!segments.every(segment => SEGMENT.test(segment))) return null
  if (!retainedAssetContentType(relativePath)) return null
  const root = resolve(assetsDir)
  const target = resolve(root, ...segments)
  return target.startsWith(root + sep) ? target : null
}

/**
 * `.output/public/_nuxt` of the build that is running. Nitro's entry stores its own URL in
 * `globalThis._importMeta_` (`.output/server/index.mjs`); its own static handler reads files
 * relative to the same directory. Null outside a production build.
 */
export function runningBuildAssetsDir(
  entryUrl: string | undefined,
  buildAssetsDir = '/_nuxt/'
): string | null {
  if (!entryUrl || !entryUrl.startsWith('file:') || entryUrl === 'file:///_entry.js') return null
  const serverDir = dirname(fileURLToPath(entryUrl))
  return resolve(serverDir, '..', 'public', ...buildAssetsDir.split('/').filter(Boolean))
}
