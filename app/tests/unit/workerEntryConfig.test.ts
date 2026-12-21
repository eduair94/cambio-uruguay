import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { hashedChunkFileNames, letBuildAssetsFallThrough } from '../../utils/deploySkew'
import { ROBOTS_INDEXABLE } from '../../utils/robotsMeta'

// Evaluate the actual configuration with only its data imports supplied.
const filename = new URL('../../nuxt.config.ts', import.meta.url)
const source = readFileSync(filename, 'utf8')
  // Whole import statements, single- or multi-line.
  .replace(/^import\s[\s\S]*?\sfrom\s+['"][^'"]+['"];?$/gm, '')
  .replace('export default defineNuxtConfig(', 'globalThis.captured = defineNuxtConfig(')
  .replaceAll('import.meta.url', JSON.stringify(filename.href))
const context: Record<string, any> = {
  process: { env: {} },
  fileURLToPath,
  URL,
  CONSENT_STRICT_REGIONS: [],
  EXTRA_LOCALES: [],
  ORGANIZATION_SAME_AS: [],
  ANY_LOCALE_PREFIX_PATTERN: /^$/,
  SITEMAP_NOINDEX_PATTERN: /^$/,
  SHARED_LINK_PATTERN: /^$/,
  localePrefixPattern: () => /^$/,
  extraMessagesVersion: () => 'worker-test',
  I18N_MESSAGE_SOURCES: [],
  i18nMessagesVersion: () => 'workertest',
  hashedChunkFileNames,
  letBuildAssetsFallThrough,
  ROBOTS_INDEXABLE,
  preloadLatinTextFont: () => 1,
  defineNuxtConfig: (config: unknown) => config,
}
runInNewContext(
  ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText,
  context
)

describe('worker entry selection', () => {
  it('starts the deployed worker with the production Vue runtime', () => {
    const require = createRequire(import.meta.url)
    const { apps } = require('../../ecosystem.config.cjs')
    const worker = apps.find((app: { name: string }) => app.name === 'cambio-uruguay')
    expect(worker.script).toBe('./.output/server/index.mjs')
    expect(worker.env.NODE_ENV).toBe('production')
    expect(worker.node_args).toBe('--max-old-space-size=1024')
  })

  it('leaves the development worker entry and HMR transport to Nitro', () => {
    const config = { dev: true, entry: 'nitro-dev-entry' }
    context.captured.hooks['nitro:config'](config)
    expect(config.entry).toBe('nitro-dev-entry')
    expect(context.captured.nitro.entry).toBeUndefined()
  })
  it('warms the production worker before it joins the PM2 shared socket', () => {
    const config = {
      dev: false,
      entry: 'node-server-entry',
      publicAssets: [{ baseURL: '/_nuxt/', dir: '/build/dist/client/_nuxt', maxAge: 31536000 }],
    }
    context.captured.hooks['nitro:config'](config)
    expect(config.entry).toBe(fileURLToPath(new URL('../../server/entry.ts', import.meta.url)))
  })

  it('lets a retained client file reach server/routes/_nuxt instead of the static 404', () => {
    const publicAssets: { baseURL: string; fallthrough?: boolean }[] = [{ baseURL: '/_nuxt/' }]
    context.captured.hooks['nitro:config']({ dev: false, entry: 'x', publicAssets })
    expect(publicAssets[0].fallthrough).toBe(true)
    expect(() =>
      context.captured.hooks['nitro:config']({ dev: false, entry: 'x', publicAssets: [] })
    ).toThrow(/deploy-skew/)
  })

  it('names every server chunk with its content hash', () => {
    let hook: ((nitro: unknown, config: { output: { chunkFileNames: unknown } }) => void) | null =
      null
    context.captured.hooks['nitro:init']({
      hooks: { hook: (name: string, fn: typeof hook) => name === 'rollup:before' && (hook = fn) },
    })
    const config = { output: { chunkFileNames: () => 'chunks/routes/api/x.get.mjs' } }
    hook!({}, config)
    expect((config.output.chunkFileNames as () => string)()).toBe(
      'chunks/routes/api/x.get-[hash].mjs'
    )
  })
})
