// @vitest-environment node
import { createRequire } from 'node:module'
import { JSDOM } from 'jsdom'
import { build, type Plugin, type Rollup } from 'vite'
import { beforeAll, describe, expect, it } from 'vitest'
import { bindLeafletCluster } from '../../modules/leaflet-cluster-binding/binding'

const file = createRequire(import.meta.url).resolve('leaflet.markercluster')
const ENTRY = 'virtual:map-entry'

/** Loads the plugin the way components/map/LocationsMap.vue does, on a page whose `L` is taken. */
const entry: Plugin = {
  name: 'map-entry',
  resolveId: id => (id === ENTRY ? `\0${ENTRY}` : undefined),
  load: id =>
    id === `\0${ENTRY}`
      ? `window.result = import('leaflet').then(async mod => {
           const leaflet = mod.default ?? mod
           await import('leaflet.markercluster')
           return typeof leaflet.markerClusterGroup
         }).catch(error => 'failed: ' + error.message)`
      : undefined,
}

/** A real production bundle: a hand-made CommonJS wrapper hid the bundler's proxy modules. */
async function bundle(plugins: Plugin[]): Promise<string> {
  const output = await build({
    configFile: false,
    logLevel: 'silent',
    root: createRequire(import.meta.url)
      .resolve('../../package.json')
      .replace(/package\.json$/, ''),
    plugins: [entry, ...plugins],
    build: {
      write: false,
      minify: false,
      rollupOptions: { input: ENTRY, output: { format: 'iife', inlineDynamicImports: true } },
    },
  })
  return ([output].flat() as Rollup.RollupOutput[])[0]!.output[0].code
}

function open(code: string) {
  const { window } = new JSDOM('<body></body>', { runScripts: 'outside-only' })
  // Another script owns the global before and after Leaflet loads.
  window.eval(
    'Object.defineProperty(window, "L", { get: () => ({ someoneElse: true }), set() {} })'
  )
  window.eval(code)
  return window as unknown as { result: Promise<string>; L: unknown }
}

describe('leaflet.markercluster in the bundle', () => {
  let bound = ''
  let asPublished = ''
  beforeAll(async () => {
    asPublished = await bundle([])
    bound = await bundle([{ name: 'bind', enforce: 'pre', transform: bindLeafletCluster }])
  }, 60_000)

  it('extends the module even when another script took the global L (issue 13)', async () => {
    await expect(async () => open(asPublished).result).rejects.toThrow()
    const page = open(bound)
    await expect(page.result).resolves.toBe('function')
    expect(page.L).toEqual({ someoneElse: true })
  })

  it('leaves no require for the browser to trip on (issue 3T: every map was down)', () => {
    expect(bound).not.toMatch(/\brequire\(["'`]/)
  })

  it('touches only the file itself, never the proxies the bundler derives from it', () => {
    expect(bindLeafletCluster('x', file)).toBeDefined()
    expect(bindLeafletCluster('x', `\0${file}?commonjs-es-import`)).toBeUndefined()
    expect(bindLeafletCluster('x', `${file}?commonjs-module`)).toBeUndefined()
    expect(bindLeafletCluster('x', '/app/components/map/LocationsMap.vue')).toBeUndefined()
  })
})
