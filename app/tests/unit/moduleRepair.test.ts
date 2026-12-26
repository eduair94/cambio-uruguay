import { describe, expect, it, vi } from 'vitest'
import {
  createModuleRepair,
  holdNuxtReload,
  mayReloadFor,
  mismatchedModule,
  refreshModule,
} from '../../utils/moduleRepair'

const origin = 'https://cambio-uruguay.com'
const url = `${origin}/_nuxt/BJlzX8-i.js`
const missing = (file: string) =>
  new SyntaxError(`The requested module '${file}' does not provide an export named 'a'`)

describe('which file the browser says is wrong (CAMBIO-URUGUAY-BACKEND-3Y)', () => {
  it('resolves the name each engine gives, also through the error Nuxt wraps it in', () => {
    expect(mismatchedModule(missing('./BJlzX8-i.js'), origin)).toBe(url)
    expect(
      mismatchedModule(
        new SyntaxError(`The requested module '${url}' doesn't provide an export named: 'a'`),
        origin
      )
    ).toBe(url)
    const wrapped = Object.assign(new Error('Server Error'), { cause: missing('./BJlzX8-i.js') })
    expect(mismatchedModule(wrapped, origin)).toBe(url)
  })

  it('says there is no name to act on for Safari and for files that are not ours', () => {
    expect(
      mismatchedModule(new SyntaxError("Importing binding name 'a' is not found."), origin)
    ).toBeNull()
    for (const file of ['https://evil.example/_nuxt/x.js', '/other/x.js', './private words.js'])
      expect(mismatchedModule(missing(file), origin)).toBeNull()
  })

  it('is not about any other error', () => {
    expect(mismatchedModule(new TypeError('x is not a function'), origin)).toBeUndefined()
    expect(mismatchedModule('text', origin)).toBeUndefined()
    const loop: { message: string; cause?: unknown } = { message: 'x' }
    loop.cause = loop
    expect(mismatchedModule(loop, origin)).toBeUndefined()
  })
})

/** A browser whose service worker and HTTP cache hold `held` while the site serves `published`. */
function browser(held: string, published: string, options: { sticky?: boolean } = {}) {
  let worker: string | null = held
  let http = held
  const calls: Array<[string, RequestCache | undefined]> = []
  const fetcher = vi.fn(async (target: string, init?: RequestInit) => {
    calls.push([target, init?.cache])
    if (target.includes('?')) return new Response(published)
    if (worker !== null) return new Response(worker)
    if (init?.cache === 'reload' && !options.sticky) http = published
    return new Response(http)
  })
  const stores = {
    keys: async () => ['workbox-precache-v2'],
    open: async () => ({
      delete: async () => {
        worker = null
        return true
      },
    }),
  }
  return {
    calls,
    fetcher: fetcher as unknown as typeof fetch,
    stores: stores as unknown as CacheStorage,
    now: () => worker ?? http,
  }
}

describe('replacing the wrong copy', () => {
  it('gets past the service worker and the HTTP cache', async () => {
    const visitor = browser('export{b}', 'export{a,b}')
    expect(await refreshModule(url, visitor.fetcher, visitor.stores)).toEqual({
      copy: 'replaced',
      length: 9,
    })
    expect(visitor.now()).toBe('export{a,b}')
  })

  it('leaves everything alone when the browser already has the published file', async () => {
    const visitor = browser('export{a}', 'export{a}')
    expect(await refreshModule(url, visitor.fetcher, visitor.stores)).toEqual({
      copy: 'same',
      length: 9,
    })
    expect(visitor.calls).toEqual([
      [url, 'force-cache'],
      [`${url}?fresh=1`, 'no-store'],
    ])
  })

  it('does not claim a repair when the wrong copy keeps coming back or a read fails', async () => {
    const proxy = browser('export{b}', 'export{a,b}', { sticky: true })
    expect((await refreshModule(url, proxy.fetcher, proxy.stores)).copy).toBe('stuck')
    const offline = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    })
    expect((await refreshModule(url, offline as unknown as typeof fetch, undefined)).copy).toBe(
      'unavailable'
    )
    const gone = vi.fn(async () => new Response('no', { status: 404 }))
    expect((await refreshModule(url, gone as unknown as typeof fetch, undefined)).copy).toBe(
      'unavailable'
    )
  })

  it('checks a file once for the recovery and the report', async () => {
    const refresh = vi.fn(async () => ({ copy: 'same' as const, length: 1 }))
    const repair = createModuleRepair(refresh)
    await Promise.all([repair(url), repair(url)])
    expect(refresh).toHaveBeenCalledOnce()
  })
})

describe('reloading by itself', () => {
  it('reloads once per file, and never when the tab cannot remember it did', () => {
    const kept = new Map<string, string>()
    const storage = () =>
      ({
        getItem: (key: string) => kept.get(key) ?? null,
        setItem: (key: string, value: string) => void kept.set(key, value),
      }) as unknown as Storage
    expect(mayReloadFor(url, storage)).toBe(true)
    expect(mayReloadFor(url, storage)).toBe(false)
    expect(mayReloadFor(`${origin}/_nuxt/other.js`, storage)).toBe(true)
    // Two files taking turns do not loop either.
    expect(mayReloadFor(url, storage)).toBe(false)
    expect(
      mayReloadFor(url, () => {
        throw new Error('storage unavailable')
      })
    ).toBe(false)
  })
  it('leaves the mark that makes Nuxt skip its own reload of that path', () => {
    const setItem = vi.fn()
    holdNuxtReload('/historico/brou?a=1', () => ({ setItem }) as unknown as Storage, 1000)
    expect(setItem).toHaveBeenCalledWith(
      'nuxt:reload',
      JSON.stringify({ path: '/historico/brou?a=1', expires: 21_000 })
    )
    expect(() =>
      holdNuxtReload('/', () => {
        throw new Error('storage unavailable')
      })
    ).not.toThrow()
  })
})
