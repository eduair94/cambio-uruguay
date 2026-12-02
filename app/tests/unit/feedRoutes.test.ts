// Los routes de los feeds públicos por HTTP: cabeceras, 304 condicional y 503 cuando la fuente no
// contesta. El formato del XML lo cubre publicFeeds.test.ts. Ver docs/app/RSS_FEEDS.md, «HTTP».
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { installNitroGlobals } from './helpers/nitro'

let headers: Record<string, string> = {}
let request: Record<string, string | undefined> = {}
let status = 200

installNitroGlobals()
vi.stubGlobal('setResponseHeaders', (_e: unknown, h: Record<string, string>) =>
  Object.assign(headers, h)
)
vi.stubGlobal('setResponseHeader', (_e: unknown, k: string, v: string) => (headers[k] = v))
vi.stubGlobal('getRequestHeader', (_e: unknown, k: string) => request[k])
vi.stubGlobal('setResponseStatus', (_e: unknown, s: number) => (status = s))

const event = {} as never
type Handler = (e: never) => Promise<string> | string

beforeEach(() => {
  headers = {}
  request = {}
  status = 200
})

describe('/feeds/novedades.xml', () => {
  it('serves RSS with cache, CORS, noindex, ETag and Last-Modified', async () => {
    const handler = (await import('../../server/routes/feeds/novedades.xml')).default as Handler
    const body = await handler(event)
    expect(status).toBe(200)
    expect(body.startsWith('<?xml')).toBe(true)
    expect(headers['content-type']).toBe('application/rss+xml; charset=utf-8')
    expect(headers['cache-control']).toContain('s-maxage=900')
    expect(headers['access-control-allow-origin']).toBe('*')
    expect(headers['x-robots-tag']).toBe('noindex')
    expect(headers.etag).toMatch(/^W\/"[\w-]+"$/)
    expect(Number.isFinite(Date.parse(headers['last-modified']!))).toBe(true)
  })

  it('answers 304 with an empty body to a matching If-None-Match or If-Modified-Since', async () => {
    const handler = (await import('../../server/routes/feeds/novedades.xml')).default as Handler
    await handler(event)
    const { etag, 'last-modified': lastModified } = { ...headers }

    request['if-none-match'] = `"otro", ${etag}`
    expect(await handler(event)).toBe('')
    expect(status).toBe(304)

    status = 200
    delete request['if-none-match']
    request['if-modified-since'] = lastModified
    expect(await handler(event)).toBe('')
    expect(status).toBe(304)

    status = 200
    request['if-modified-since'] = 'Mon, 01 Jan 2024 00:00:00 GMT'
    expect((await handler(event)).length).toBeGreaterThan(0)
    expect(status).toBe(200)
  })
})

describe('/feeds/index.opml', () => {
  it('serves OPML listing every public feed', async () => {
    const { PUBLIC_FEEDS, feedUrl } = await import('../../utils/publicFeeds')
    const handler = (await import('../../server/routes/feeds/index.opml')).default as Handler
    const body = await handler(event)
    expect(headers['content-type']).toBe('text/x-opml; charset=utf-8')
    for (const feed of PUBLIC_FEEDS) expect(body).toContain(`xmlUrl="${feedUrl(feed)}"`)
  })
})

describe('/feeds/termometro.xml', () => {
  it('answers 503 + Retry-After, not an empty feed, when Mongo fails', async () => {
    vi.doMock('../../server/utils/db', () => ({
      connectDb: () => Promise.reject(new Error('down')),
    }))
    vi.doMock('../../server/models/MarketTrends', () => ({ MarketTrendReportModel: {} }))
    const handler = (await import('../../server/routes/feeds/termometro.xml')).default as Handler
    await expect(handler(event)).rejects.toMatchObject({ statusCode: 503 })
    expect(headers['retry-after']).toBe('300')
    expect(headers['cache-control']).toBe('no-store')
  })
})
