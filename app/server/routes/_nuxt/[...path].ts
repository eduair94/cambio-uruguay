// A client file from a previous deploy, for tabs and cached HTML that still run that build.
//
// Only reached when Nitro's static handler did not have the file on the list it baked at build
// time: the build assets directory is `fallthrough` (utils/deploySkew.ts explains both halves).
// scripts/retain-client-assets.sh decides what stays on disk and for how long; this route only
// serves what is there.
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import type { H3Event } from 'h3'
import {
  resolveRetainedAsset,
  retainedAssetContentType,
  runningBuildAssetsDir,
} from '../../utils/retainedClientAssets'

function notFound(event: H3Event) {
  // A 404 here is the browser asking for a file no build kept. It must not inherit the route
  // rule's year-long `immutable`: the edge and the browser would keep the miss after a fix.
  setResponseHeader(event, 'cache-control', 'no-store')
  return createError({ statusCode: 404, statusMessage: 'Asset not found' })
}

export default defineEventHandler(async event => {
  if (event.method !== 'GET' && event.method !== 'HEAD') {
    setResponseHeader(event, 'allow', 'GET, HEAD')
    throw createError({ statusCode: 405, statusMessage: 'Method Not Allowed' })
  }
  const buildAssetsDir = useRuntimeConfig().app.buildAssetsDir || '/_nuxt/'
  const assetsDir = runningBuildAssetsDir(
    (globalThis as { _importMeta_?: { url?: string } })._importMeta_?.url,
    buildAssetsDir
  )
  const file = assetsDir && resolveRetainedAsset(assetsDir, getRouterParam(event, 'path') || '')
  const type = file && retainedAssetContentType(file)
  if (!file || !type) throw notFound(event)

  const info = await stat(file).catch(() => null)
  if (!info?.isFile()) throw notFound(event)

  setResponseHeaders(event, {
    'content-type': type,
    'content-length': String(info.size),
    'cache-control': 'public, max-age=31536000, immutable',
    'last-modified': info.mtime.toUTCString(),
    'x-content-type-options': 'nosniff',
  })
  // Node drops the body of a HEAD response by itself; the chunk-error probe sends HEAD.
  return sendStream(event, createReadStream(file))
})
