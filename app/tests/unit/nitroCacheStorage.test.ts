import { createRequire } from 'node:module'
import { createStorage } from 'unstorage'
import lruCacheDriver from 'unstorage/drivers/lru-cache'
import { beforeAll, describe, expect, it, vi } from 'vitest'

// What defineCachedEventHandler/defineCachedFunction keep lives under Nitro's `cache` base. With no
// mount of its own it lands in the root memory storage, which never evicts (Nitro passes a `ttl`
// that driver ignores): every distinct key stayed until pm2 killed the worker at its memory limit,
// which a bot crawling filter combinations reached in under two hours (2026-12-18). The bound that
// holds is `maxSize`, in bytes; without it unstorage's lru-cache driver does not measure entries.

type CacheStorage = { driver?: string; max?: number; maxSize?: number }
let storage: CacheStorage | undefined

beforeAll(async () => {
  vi.stubGlobal('defineNuxtConfig', (value: unknown) => value)
  try {
    const config = (await import('../../nuxt.config')).default as unknown as {
      nitro: { storage: Record<string, CacheStorage> }
    }
    storage = config.nitro.storage.cache
  } finally {
    vi.unstubAllGlobals()
  }
})

describe('Nitro handler cache', () => {
  it('is an LRU bounded in bytes, at most a sixteenth of a worker heap', () => {
    const { apps } = createRequire(import.meta.url)('../../ecosystem.config.cjs')
    const worker = apps.find((app: { name: string }) => app.name === 'cambio-uruguay')
    const heapMb = Number(/--max-old-space-size=(\d+)/.exec(worker.node_args)?.[1])
    expect(heapMb).toBeGreaterThan(0)
    expect(storage?.driver).toBe('lru-cache')
    expect(storage?.maxSize).toBeGreaterThan(0)
    // The driver counts JSON characters; the cached entry is the handler's object, a few times
    // heavier on the heap. A sixteenth in JSON leaves the bulk of the heap to the rest.
    expect(storage?.maxSize).toBeLessThanOrEqual((heapMb * 1024 * 1024) / 16)
  })

  it('evicts the least recently used entry once full, keeping keys usable by getKeys', async () => {
    const cache = createStorage({
      driver: lruCacheDriver({ max: storage?.max, maxSize: 3000 }),
    })
    // An entry shaped like Nitro's: an object, measured by its JSON length.
    const entry = (n: number) => ({ value: { body: { rows: 'x'.repeat(900), n } }, mtime: n })
    await cache.setItem('nitro:handlers:hot.json', entry(0))
    for (let n = 1; n <= 5; n++) {
      await cache.getItem('nitro:handlers:hot.json')
      await cache.setItem(`nitro:handlers:variant-${n}.json`, entry(n))
    }
    const keys = await cache.getKeys()
    expect(keys).toContain('nitro:handlers:hot.json')
    expect(keys).not.toContain('nitro:handlers:variant-1.json')
    expect(keys.length).toBeLessThan(6)
  })
})
