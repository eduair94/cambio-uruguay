import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import worker, {
  BYPASS_HEADER,
  FEEDS,
  FeedStore,
  MAX_REFRESH_S,
  MIN_REFRESH_S,
  RETRY_S,
  isValidFeed,
  refreshDelaySeconds,
  type FeedStoreState,
} from '../../cloudflare/feeds-worker/worker.js'

// El Worker de `/feeds/*` (`cloudflare/feeds-worker/worker.js`): IFTTT tiene que recibir el feed
// aunque el origen tarde, falle o conteste basura. Ver `docs/app/LINKEDIN_FEED.md`.

const RSS = '<?xml version="1.0"?><rss version="2.0"><channel><item><guid>a</guid></item></channel></rss>\n'

function originResponse(body = RSS, init: { status?: number; type?: string; cc?: string } = {}) {
  return new Response(body, {
    status: init.status ?? 200,
    headers: {
      'content-type': init.type ?? 'application/rss+xml; charset=utf-8',
      'cache-control': init.cc ?? 'public, max-age=0, s-maxage=120',
      'x-robots-tag': 'noindex',
    },
  })
}

function makeState() {
  const data = new Map<string, unknown>()
  let alarm: number | null = null
  const pending: Promise<unknown>[] = []
  const state: FeedStoreState = {
    storage: {
      get: async k => data.get(k),
      put: async (k, v) => {
        data.set(k, v)
      },
      getAlarm: async () => alarm,
      setAlarm: async at => {
        alarm = at
      },
    },
    waitUntil: p => {
      pending.push(p)
    },
  }
  return { state, data, pending, alarm: () => alarm }
}

const req = (path = '/feeds/linkedin.xml', method = 'GET') =>
  new Request(`https://feed-store${path}`, { method })

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('isValidFeed', () => {
  it('acepta sólo un RSS completo con 200 y XML', () => {
    expect(isValidFeed(200, 'application/rss+xml', RSS)).toBe(true)
    expect(isValidFeed(502, 'application/rss+xml', RSS)).toBe(false)
    expect(isValidFeed(200, 'text/html', '<html>Bad gateway</html>')).toBe(false)
    expect(isValidFeed(200, 'application/rss+xml', RSS.slice(0, 40))).toBe(false)
    expect(isValidFeed(200, 'application/rss+xml', '')).toBe(false)
  })
})

describe('refreshDelaySeconds', () => {
  it('sigue el s-maxage del origen, acotado', () => {
    expect(refreshDelaySeconds('public, max-age=0, s-maxage=120')).toBe(120)
    expect(refreshDelaySeconds('public, s-maxage=55434')).toBe(MAX_REFRESH_S)
    expect(refreshDelaySeconds('public, s-maxage=5')).toBe(MIN_REFRESH_S)
    expect(refreshDelaySeconds(null)).toBe(MAX_REFRESH_S)
  })
})

describe('FeedStore', () => {
  it('sin copia, espera al origen una vez y la guarda', async () => {
    const fetchMock = vi.fn(async () => originResponse())
    vi.stubGlobal('fetch', fetchMock)
    const { state, data, alarm } = makeState()
    const store = new FeedStore(state, {}, () => 1_000_000)

    const res = await store.fetch(req())
    expect(res.status).toBe(200)
    expect(await res.text()).toBe(RSS)
    expect(res.headers.get('content-type')).toContain('rss')
    expect(res.headers.get('x-robots-tag')).toBe('noindex')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect((data.get('entry') as { refreshAt: number }).refreshAt).toBe(1_000_000 + 120_000)
    expect(alarm()).toBe(1_000_000 + 120_000)
  })

  it('con copia vencida contesta en el acto aunque el origen no conteste nunca', async () => {
    const { state, data, pending } = makeState()
    data.set('entry', {
      body: RSS,
      contentType: 'application/rss+xml',
      robots: 'noindex',
      fetchedAt: 0,
      refreshAt: 1000,
    })
    // El origen trabado: la promesa no se resuelve jamás.
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})))
    const store = new FeedStore(state, {}, () => 5_000_000)

    const res = await store.fetch(req())
    expect(res.status).toBe(200)
    expect(await res.text()).toBe(RSS)
    expect(res.headers.get('x-feed-age')).toBe('5000')
    expect(pending).toHaveLength(1) // la relectura quedó en segundo plano
  })

  it('con copia al día no va al origen', async () => {
    const fetchMock = vi.fn(async () => originResponse())
    vi.stubGlobal('fetch', fetchMock)
    const { state, data } = makeState()
    data.set('entry', {
      body: RSS,
      contentType: 'application/rss+xml',
      robots: 'noindex',
      fetchedAt: 0,
      refreshAt: 10_000,
    })
    const store = new FeedStore(state, {}, () => 5_000)
    const res = await store.fetch(req('/feeds/x.xml', 'HEAD'))
    expect(res.status).toBe(200)
    expect(await res.text()).toBe('')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('una respuesta que no es un RSS no pisa la copia buena', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => originResponse('<html>502</html>', { status: 502, type: 'text/html' }))
    )
    const { state, data, alarm } = makeState()
    const good = {
      body: RSS,
      contentType: 'application/rss+xml',
      robots: 'noindex',
      fetchedAt: 0,
      refreshAt: 1000,
    }
    data.set('entry', good)
    data.set('path', '/feeds/x.xml')
    const store = new FeedStore(state, {}, () => 2000)

    await store.alarm()
    expect(data.get('entry')).toEqual(good)
    expect((data.get('meta') as { lastError: string }).lastError).toContain('502')
    expect(alarm()).toBe(2000 + RETRY_S * 1000)

    const res = await store.fetch(req('/feeds/x.xml'))
    expect(await res.text()).toBe(RSS)
    expect(res.headers.get('x-feed-last-error')).toContain('502')
  })

  it('sin copia y con el origen caído contesta 503 (el Worker cae al origen)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => originResponse('', { status: 503, type: 'text/html' })))
    const { state } = makeState()
    const res = await new FeedStore(state, {}, () => 1).fetch(req())
    expect(res.status).toBe(503)
  })

  it('no sirve rutas que no son feeds', async () => {
    const { state } = makeState()
    const res = await new FeedStore(state, {}).fetch(req('/feeds/../secret'))
    expect(res.status).toBe(404)
  })
})

describe('Worker', () => {
  it('si el Durable Object falla, pasa el pedido al origen', async () => {
    const fetchMock = vi.fn(async () => originResponse())
    vi.stubGlobal('fetch', fetchMock)
    const env = {
      FEEDS: {
        idFromName: (n: string) => n,
        get: () => ({
          fetch: async () => {
            throw new Error('DO caído')
          },
        }),
      },
    }
    const res = await worker.fetch(new Request('https://cambio-uruguay.com/feeds/x.xml'), env)
    expect(res.status).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('la lectura del Durable Object lleva la marca y el Worker la pasa al origen (sin bucle)', async () => {
    const seen: Request[] = []
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      seen.push(new Request(input, init))
      return originResponse()
    })
    vi.stubGlobal('fetch', fetchMock)
    const { state } = makeState()
    await new FeedStore(state, {}, () => 1).fetch(req('/feeds/x.xml'))
    expect(seen[0].headers.get(BYPASS_HEADER)).toBe('1')

    const doGet = vi.fn()
    const env = { FEEDS: { idFromName: (n: string) => n, get: doGet } }
    const res = await worker.fetch(seen[0], env)
    expect(res.status).toBe(200)
    expect(doGet).not.toHaveBeenCalled()
  })

  it('sirve desde el Durable Object sin tocar el origen', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const env = {
      FEEDS: {
        idFromName: (n: string) => n,
        get: () => ({ fetch: async () => new Response(RSS, { status: 200 }) }),
      },
    }
    const res = await worker.fetch(new Request('https://cambio-uruguay.com/feeds/linkedin.xml'), env)
    expect(await res.text()).toBe(RSS)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

/**
 * Las rutas de los feeds PÚBLICOS (`app/utils/publicFeeds.ts`, docs/app/RSS_FEEDS.md), leídas como
 * texto: este test es del build del backend y no importa módulos del app. Esos feeds pasan derecho
 * al origen a propósito: el Durable Object existe por los timeouts de IFTTT, rechaza lo que no es
 * `<rss` (el OPML) y no contesta 304; a un lector le alcanza la caché del borde.
 */
function publicFeedPaths(): string[] {
  const src = readFileSync(join(__dirname, '../../app/utils/publicFeeds.ts'), 'utf8')
  const paths = [...src.matchAll(/(?:path:|FEEDS_OPML_PATH =) '(\/feeds\/[^']+)'/g)].map(m => m[1]!)
  return paths
}

describe('FEEDS', () => {
  it('cubre cada feed de IFTTT del app: uno nuevo sin sumar acá volvería a depender del origen', () => {
    const dir = join(__dirname, '../../app/server/routes/feeds')
    const publicPaths = new Set(publicFeedPaths())
    const routes = readdirSync(dir)
      .filter(f => f.endsWith('.ts'))
      .map(f => `/feeds/${f.replace(/\.ts$/, '')}`)
      .filter(path => !publicPaths.has(path))
      .sort()
    expect(routes.length).toBeGreaterThan(0)
    expect([...FEEDS].sort()).toEqual(routes)
  })

  it('no toma ningún feed público: esos pasan derecho al origen', () => {
    const publicPaths = publicFeedPaths()
    expect(publicPaths).toContain('/feeds/newsletter.xml')
    expect(publicPaths).toContain('/feeds/index.opml')
    for (const path of publicPaths) expect(FEEDS).not.toContain(path)
  })
})
