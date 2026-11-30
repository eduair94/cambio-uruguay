import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import type { Event } from '@sentry/nuxt'
import {
  SERVER_CHUNK_HASH,
  hashedChunkFileNames,
  letBuildAssetsFallThrough,
  withContentHash,
} from '../../utils/deploySkew'
import { sanitizeSentryEvent } from '../../utils/sentryPrivacy'
import {
  resolveRetainedAsset,
  retainedAssetContentType,
  runningBuildAssetsDir,
} from '../../server/utils/retainedClientAssets'

describe('server chunk names carry a content hash (deploy skew, half 2)', () => {
  it('puts [hash] before the extension of every name Nitro picks', () => {
    expect(withContentHash('chunks/routes/api/life-plan-rates.get.mjs')).toBe(
      'chunks/routes/api/life-plan-rates.get-[hash].mjs'
    )
    expect(withContentHash('chunks/nitro/[name].mjs')).toBe('chunks/nitro/[name]-[hash].mjs')
    expect(withContentHash('chunks/_/[name].mjs')).toBe('chunks/_/[name]-[hash].mjs')
    expect(withContentHash('chunks/x-[hash].mjs')).toBe('chunks/x-[hash].mjs')
  })

  it("wraps Nitro's chunkFileNames function instead of replacing its folders", () => {
    const nitro = (chunk: { name: string }) => `chunks/routes/api/${chunk.name}.mjs`
    const wrapped = hashedChunkFileNames(nitro as never) as (chunk: never) => string
    expect(wrapped({ name: 'cars.get' } as never)).toBe('chunks/routes/api/cars.get-[hash].mjs')
    expect(hashedChunkFileNames(undefined)).toBe('[name]-[hash].mjs')
  })

  it('the Sentry frame drops the hash, so an issue does not split on every deploy', () => {
    for (const [hashed, plain] of [
      ['life-plan-rates.get-Ab3_x-9Z.mjs', 'life-plan-rates.get.mjs'],
      ['nitro-0123abcd.mjs', 'nitro.mjs'],
      ['rankingTiers-CFQ4jMoI-zz99YY88.mjs', 'rankingTiers-CFQ4jMoI.mjs'],
    ]) {
      expect(hashed.replace(SERVER_CHUNK_HASH, '')).toBe(plain)
    }
    // Browser chunks are a bare hash with .js: untouched.
    expect('Cbk5Rk0m.js'.replace(SERVER_CHUNK_HASH, '')).toBe('Cbk5Rk0m.js')

    const event = {
      exception: {
        values: [
          {
            type: 'TypeError',
            value: 'x is not a function',
            stacktrace: {
              frames: [
                {
                  filename: 'file:///srv/.output/server/chunks/nitro/nitro-Q1w2E3r4.mjs',
                  lineno: 2,
                },
                { filename: 'https://cambio-uruguay.com/_nuxt/Cbk5Rk0m.js', lineno: 1 },
              ],
            },
          },
        ],
      },
    } as unknown as Event
    const config = {
      dsn: 'https://public@sentry.example.invalid/1',
      enabled: true,
      environment: 'production',
      release: 'cambio-uruguay-app@0123456789ab',
    }
    const frames = sanitizeSentryEvent(event, {}, config, 'nitro')?.exception?.values?.[0]
      .stacktrace?.frames
    expect(frames?.map(frame => frame.filename)).toEqual(['nitro.mjs', 'Cbk5Rk0m.js'])
  })
})

describe('build assets fall through to the retained-asset route (deploy skew, half 1)', () => {
  it("marks only Nuxt's build assets directory", () => {
    const assets = [
      { baseURL: '/_nuxt/', dir: '/b/dist/client/_nuxt', maxAge: 31536000 },
      { baseURL: '/i18n-messages', dir: '/i18n/extra', maxAge: 86400 },
      { dir: '/public' },
    ]
    expect(letBuildAssetsFallThrough(assets)).toBe(1)
    expect(assets.map(asset => (asset as { fallthrough?: boolean }).fallthrough)).toEqual([
      true,
      undefined,
      undefined,
    ])
  })

  it('reports zero when Nuxt no longer names the directory, so the build can refuse', () => {
    expect(letBuildAssetsFallThrough([{ baseURL: '/assets/' }])).toBe(0)
    expect(letBuildAssetsFallThrough(undefined)).toBe(0)
  })
})

describe('retained client asset resolution', () => {
  let root: string | undefined
  afterEach(() => {
    if (root) rmSync(root, { recursive: true, force: true })
    root = undefined
  })

  it('resolves hashed build files inside the assets directory', () => {
    const dir = resolve('/srv/app/.output/public/_nuxt')
    expect(resolveRetainedAsset(dir, 'Cbk5Rk0m.js')).toBe(join(dir, 'Cbk5Rk0m.js'))
    expect(resolveRetainedAsset(dir, '_key_-BU9EmhPL.css')).toBe(join(dir, '_key_-BU9EmhPL.css'))
    expect(resolveRetainedAsset(dir, 'builds/meta/x.json')).toBe(join(dir, 'builds/meta/x.json'))
  })

  it('refuses traversal, dotfiles, encodings, unknown kinds and deep paths', () => {
    const dir = resolve('/srv/app/.output/public/_nuxt')
    for (const bad of [
      '',
      '../server/index.mjs',
      'a/../../x.js',
      '.env.js',
      'x/.hidden.js',
      '%2e%2e/x.js',
      'a\\b.js',
      'x.js/',
      'server.mjs.txt',
      'noext',
      'a/b/c/d/e.js',
      `${'a'.repeat(161)}.js`,
    ]) {
      expect(resolveRetainedAsset(dir, bad), bad).toBeNull()
    }
  })

  it('names the content type of each kind of file a build emits', () => {
    expect(retainedAssetContentType('a.js')).toBe('text/javascript; charset=utf-8')
    expect(retainedAssetContentType('a.CSS')).toBe('text/css; charset=utf-8')
    expect(retainedAssetContentType('a.woff2')).toBe('font/woff2')
    expect(retainedAssetContentType('a.html')).toBeNull()
  })

  it("finds the running build's public directory from Nitro's entry URL", () => {
    root = mkdtempSync(join(tmpdir(), 'cu-deploy-skew-'))
    const assets = join(root, 'public', '_nuxt')
    mkdirSync(assets, { recursive: true })
    mkdirSync(join(root, 'server'))
    writeFileSync(join(assets, 'Old12345.js'), 'export{}')
    const entry = pathToFileURL(join(root, 'server', 'index.mjs')).href
    expect(runningBuildAssetsDir(entry)).toBe(assets)
    expect(resolveRetainedAsset(runningBuildAssetsDir(entry)!, 'Old12345.js')).toBe(
      join(assets, 'Old12345.js')
    )
    // Nitro's placeholder when no entry set it, and anything that is not a file URL.
    expect(runningBuildAssetsDir('file:///_entry.js')).toBeNull()
    expect(runningBuildAssetsDir(undefined)).toBeNull()
    expect(runningBuildAssetsDir('https://example.com/index.mjs')).toBeNull()
  })
})
