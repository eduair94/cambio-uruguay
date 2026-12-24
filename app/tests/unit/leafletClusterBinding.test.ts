// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { afterEach, describe, expect, it } from 'vitest'
import { bindLeafletCluster } from '../../modules/leaflet-cluster-binding/binding'

const require = createRequire(import.meta.url)
const file = require.resolve('leaflet.markercluster')
const page = window as unknown as { L?: unknown }

/** Evaluates the file the way the bundle does: as a CommonJS module that resolves `leaflet`. */
function evaluate(code: string, leaflet: unknown) {
  const module = { exports: {} }
  new Function('module', 'exports', 'require', code).call(
    module.exports,
    module,
    module.exports,
    () => leaflet
  )
}

describe('leaflet.markercluster in the bundle', () => {
  afterEach(() => delete page.L)

  it('extends the module even when another script took the global L (issue 13)', async () => {
    const source = readFileSync(file, 'utf8')
    const leaflet = (await import('leaflet')).default as Record<string, unknown>
    page.L = { someoneElse: true }
    expect(() => evaluate(source, leaflet)).toThrow()
    evaluate(bindLeafletCluster(source, file)!.code, leaflet)
    expect(typeof leaflet.markerClusterGroup).toBe('function')
    expect(page.L).toEqual({ someoneElse: true })
  })

  it('touches no other file', () => {
    expect(bindLeafletCluster('x', '/app/node_modules/leaflet/dist/leaflet-src.js')).toBeUndefined()
    expect(bindLeafletCluster('x', '/app/components/map/LocationsMap.vue')).toBeUndefined()
    expect(bindLeafletCluster('x', `${file}?commonjs-es-import`)).toBeDefined()
  })
})
