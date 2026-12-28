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
}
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
        if (url.endsWith('/precios/basket')) return null
        urls.push(url)
        throw timedOut
      })
      await expect(routes[name]({})).rejects.toMatchObject({ statusCode: 502 })
      expect(urls).toHaveLength(2)
    }
  )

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

describe('/precio/<slug>', () => {
  const page = readFileSync(resolve(__dirname, '../../pages/precio/[slug].vue'), 'utf8')

  it('una lectura que falla es 503 con «Reintentar»; un artículo que no existe, 404', () => {
    expect(page).toMatch(/<LoadError v-if="loadFailed"[^>]*@retry="retryLoad"/)
    expect(page).toMatch(
      /import\.meta\.server && loadFailed\.value\) \{[\s\S]*?setResponseStatus\(event, 503\)/
    )
    expect(page).toMatch(
      /else if \(import\.meta\.server && !detail\.value\?\.article\) \{[\s\S]*?setResponseStatus\(event, 404\)/
    )
  })
})
