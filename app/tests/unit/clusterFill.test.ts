// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { CLUSTER_LOADING, fillCluster } from '../../utils/clusterFill'

/* eslint-disable @typescript-eslint/no-explicit-any */
let L: any

function openGroup() {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const map = L.map(container, { maxZoom: 18 }).setView([-34.9, -56.16], 12)
  const group = L.markerClusterGroup({ ...CLUSTER_LOADING })
  map.addLayer(group)
  return group
}
const pins = (count: number) =>
  Array.from({ length: count }, (_, i) =>
    L.marker([-34.9 + (i % 40) / 400, -56.16 + Math.floor(i / 40) / 400])
  )

describe('fillCluster', () => {
  beforeAll(async () => {
    const mod: any = await import('leaflet')
    L = mod.default ?? mod
    ;(window as any).L = L
    await import('leaflet.markercluster')
  })

  it('redraws the groups once, however many pins come in', () => {
    const group = openGroup()
    const refresh = vi.spyOn(group, '_refreshClustersIcons')
    fillCluster(group, pins(600))
    expect(group.getLayers()).toHaveLength(600)
    expect(refresh.mock.calls.length).toBeLessThanOrEqual(1)
  })

  it('is complete when it returns and never mixes in the previous pins', async () => {
    const group = openGroup()
    // Each clock read is a second later: a group that loads in parts would stop halfway.
    let now = 0
    const clock = vi.spyOn(Date.prototype, 'getTime').mockImplementation(() => (now += 1_000))
    fillCluster(group, pins(900))
    expect(group.getLayers()).toHaveLength(900)
    fillCluster(group, pins(3))
    clock.mockRestore()
    await new Promise(done => setTimeout(done, 120))
    expect(group.getLayers()).toHaveLength(3)
  })

  it('the map fills both of its groups this way and never pin by pin', () => {
    const map = readFileSync(resolve(__dirname, '../../components/map/LocationsMap.vue'), 'utf8')
    expect(map).toContain('fillCluster(cluster, markers)')
    expect(map).toContain('fillCluster(cashCluster, markers)')
    expect(map).not.toMatch(/luster\.addLayer\(/)
    expect(map).not.toContain('chunkedLoading: true')
  })
})
