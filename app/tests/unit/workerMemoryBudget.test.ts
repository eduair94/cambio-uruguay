import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'

// pm2 restarts a worker when its RSS crosses `max_memory_restart`, and RSS is not the JS heap: it
// is the heap V8 has committed (up to --max-old-space-size, plus young and code space) and the
// native memory beside it. Measured 2026-12-18 in /proc/<pid>/smaps under a bot crawl: ~800 MiB
// of committed heap, 243-260 MiB of native malloc and ~50 MiB of mapped files, 1.27-1.31 GiB in
// all with no leak, while the cutoff was 1400M. A cutoff that a healthy worker reaches restarts it
// all day; it has to leave room for the native part above a full heap.
const NATIVE_HEADROOM_MIB = 512

describe('app worker memory budget', () => {
  it('restarts above a full heap plus its native memory', () => {
    const { apps } = createRequire(import.meta.url)('../../ecosystem.config.cjs')
    const worker = apps.find((app: { name: string }) => app.name === 'cambio-uruguay')
    const heapMiB = Number(/--max-old-space-size=(\d+)/.exec(worker.node_args)?.[1])
    const cutoffMiB = Number(/^(\d+)M$/.exec(worker.max_memory_restart)?.[1])
    expect(heapMiB).toBeGreaterThan(0)
    expect(cutoffMiB).toBeGreaterThanOrEqual(heapMiB + NATIVE_HEADROOM_MIB)
  })
})
