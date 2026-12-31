// Las rutas que leen el backend con dos topes: un tiempo agotado suelto se repite, y dos son un 502
// que Nitro no guarda. Antes, /api/precios y /api/precios/article contestaban un payload vacío, que
// el caché servía media hora como «Ese artículo no está en el catálogo».
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { installNitroGlobals } from './helpers/nitro'

const fetchMock = vi.fn()
vi.stubGlobal('$fetch', fetchMock)
vi.stubGlobal('defineCachedEventHandler', (fn: unknown) => fn)
const { useRuntimeConfig } = installNitroGlobals()

const load = async (path: string) =>
  (await import(path)).default as (event: unknown) => Promise<any>
const routes = {
  articles: await load('../../server/api/precios.get'),
  article: await load('../../server/api/precios/article.get'),
  store: await load('../../server/api/precios/store.get'),
  rates: await load('../../server/api/refinancing-rates.get'),
  regional: await load('../../server/api/regional.get'),
}
const branches = await load('../../server/api/branches.get')
vi.stubGlobal('getQuery', () => ({ id: '114' }))

const timedOut = Object.assign(new Error('aborted'), {
  name: 'FetchError',
  cause: new DOMException('The operation was aborted due to timeout', 'TimeoutError'),
})

beforeEach(() => {
  fetchMock.mockReset()
  useRuntimeConfig.mockReturnValue({ apiBaseServer: 'http://api.example', public: {} })
})

describe('un backend que no contesta a tiempo', () => {
  it.each(Object.keys(routes) as (keyof typeof routes)[])(
    '%s: dos intentos y un 502, nunca un payload vacío',
    async name => {
      const urls: string[] = []
      fetchMock.mockImplementation(async (url: string) => {
        if (name === 'articles' && url.endsWith('/precios/basket')) return { day: '2026-12-28' }
        if (url.endsWith('/regional/sources')) return { sources: [] }
        urls.push(url)
        throw timedOut
      })
      await expect(routes[name]({})).rejects.toMatchObject({ statusCode: 502 })
      expect(urls).toHaveLength(2)
    }
  )

  it('el 502 de un artículo lleva la falla que lo causó, para que Sentry la nombre', async () => {
    fetchMock.mockRejectedValue(timedOut)
    await expect(routes.article({})).rejects.toMatchObject({ statusCode: 502, cause: timedOut })
  })

  it('una canasta que no contesta tampoco se guarda como «no hay canasta»', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url.endsWith('/precios/articles')) return { day: '2026-12-28', articles: [] }
      throw timedOut
    })
    await expect(routes.articles({})).rejects.toMatchObject({ statusCode: 502 })
  })

  // El sitemap declaraba /casa/bcu/euro y siete más, y la página contestaba 404.
  it('el Banco Central no figura entre las casas que cotizan', async () => {
    const quote = { code: 'EUR', type: 'BILLETE', buy: 45, sell: 47 }
    fetchMock.mockImplementation(async (url: string) => {
      if (url === '/locations') return []
      if (url === '/localData') return { bcu: { name: 'BCU' }, brou: { name: 'BROU' } }
      return [
        { ...quote, origin: 'bcu' },
        { ...quote, origin: 'bcu', code: 'USD' },
        { ...quote, origin: 'brou' },
      ]
    })
    const directory = await branches({})
    expect(directory).toMatchObject({ quotesUsd: [], quotes: { brou: ['EUR'] }, usd: {} })
    expect(Object.keys((directory as { casas: object }).casas)).toContain('bcu')
  })

  it('el segundo intento alcanza', async () => {
    const detail = { day: '2026-12-28', article: { name: 'Arroz' }, rows: [] }
    fetchMock.mockRejectedValueOnce(timedOut).mockResolvedValueOnce(detail)
    await expect(routes.article({})).resolves.toEqual(detail)

    fetchMock
      .mockRejectedValueOnce(timedOut)
      .mockResolvedValueOnce({ rates: { a: 1 }, refinancing: { b: 2 } })
    await expect(routes.rates({})).resolves.toEqual({ a: 1, b: 2 })
  })
})

describe('/api/branches', () => {
  const answers: Record<string, unknown> = {
    '/locations': [],
    '/localData': { gales: { name: 'Gales' } },
    '/': [{ origin: 'gales', code: 'USD', type: '', buy: 38, sell: 40 }],
  }

  it('lista quién cotiza el dólar', async () => {
    fetchMock.mockImplementation(async (url: string) => answers[url])
    await expect(branches({})).resolves.toMatchObject({ quotesUsd: ['gales'] })
  })

  // Guardada media hora, esa ausencia volvía 404 las páginas de cada casa y cada sucursal.
  it.each(Object.keys(answers))(
    '%s sin respuesta es un 502, no un directorio con un hueco',
    async path => {
      fetchMock.mockImplementation(async (url: string) => {
        if (url === path) throw timedOut
        return answers[url]
      })
      await expect(branches({})).rejects.toMatchObject({ statusCode: 502 })
      expect(fetchMock.mock.calls.filter(([url]) => url === path)).toHaveLength(2)
    }
  )
})

const pageSource = (path: string) => readFileSync(resolve(__dirname, '../../pages', path), 'utf8')

describe('las páginas que leen esas rutas', () => {
  const article = pageSource('precio/[slug].vue')
  const hub = pageSource('precios-de-supermercado-uruguay.vue')
  const store = pageSource('supermercado/[slug].vue')

  it('/precio/<slug>: una lectura que falla es 503 con «Reintentar»; un artículo que no existe, 404', () => {
    expect(article).toMatch(/<LoadError v-if="loadFailed"[^>]*@retry="retryLoad"/)
    expect(article).toContain('usePageUnavailable(loadFailed.value)')
    expect(article).toMatch(
      /!loadFailed\.value && !detail\.value\?\.article\) \{[\s\S]*?setResponseStatus\(event, 404\)/
    )
  })

  it('el comparador no dice «todavía no hay una lectura» cuando la lectura falló', () => {
    expect(hub).toMatch(/<LoadError v-if="error"[^>]*@retry="refresh\(\)"/)
    expect(hub).toContain('usePageUnavailable(!!error.value)')
  })

  it.each(['casa/[origin]/index.vue', 'casa/[origin]/[intent].vue', 'sucursal/[slug].vue'])(
    '%s: una lectura que falla es 503 antes de decidir el 404',
    path => {
      const source = pageSource(path)
      // Sin `usePageUnavailable`, el 503 sale con el `s-maxage` de la familia y el borde lo guarda.
      const failed = source.search(
        /if \((?:read|directory)Error\.value\) \{\n\s+usePageUnavailable\(true\)\n\s+throw createError\(\{ statusCode: 503/
      )
      expect(failed).toBeGreaterThan(-1)
      expect(source.lastIndexOf('statusCode: 404')).toBeGreaterThan(failed)
    }
  )

  it.each([
    'casa/[origin]/index.vue',
    'casa/[origin]/[intent].vue',
    'sucursal/[slug].vue',
    'sucursal/index.vue',
    'sucursales/[origin]/[[location]].vue',
    'casas-de-cambio-abiertas-fin-de-semana.vue',
    'casas-de-cambio-en-el-interior-uruguay.vue',
  ])('%s: no suma el reintento de ofetch a los de /api/branches', path => {
    const reads = pageSource(path).match(/\(\s*'\/api\/branches'[^)]*\)/g) ?? []
    expect(reads.length).toBeGreaterThan(0)
    for (const read of reads) expect(read).toContain('retry: 0')
  })

  it('ninguna suma el reintento de ofetch a los dos intentos de la ruta', () => {
    for (const source of [article, hub, store]) {
      const reads = source.match(/useFetch<[^(]*\('\/api\/precios[^\n]*\{\n[\s\S]*?\n\}\)/g) ?? []
      expect(reads.length).toBeGreaterThan(0)
      for (const read of reads) expect(read).toContain('retry: 0')
    }
  })
})
