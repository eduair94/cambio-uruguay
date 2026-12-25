import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import * as vue from 'vue'
import type { FacebookItemView } from '../../utils/facebookItem'

// Las fichas de autos, motos y computadoras reciben las fotos copiadas de Facebook CON el aviso:
// así la tira de miniaturas está desde el primer dibujo y no empuja el resto de la página al llegar
// (docs/app/FB_FOTOS.md).

const findOne = vi.fn()
/** `fbitemdates`: cuándo se publicó cada aviso. */
const dates = vi.fn(async (): Promise<unknown[]> => [])
vi.mock('mongoose', () => ({
  default: {
    connection: {
      db: { collection: () => ({ findOne, find: () => ({ toArray: dates }) }) },
    },
  },
}))
const { facebookItemForFicha } = await import('../../server/utils/facebookItem')

const url = (id: string) => `https://www.facebook.com/marketplace/item/${id}/`
const doc = (id: string) => ({
  readAt: '2026-12-20T12:00:00.000Z',
  found: true,
  state: 'live',
  photos: [1, 2].map(n => ({ name: `fb/${id}/${String(n).repeat(16)}.jpg` })),
})

describe('facebookItemForFicha', () => {
  beforeEach(() => findOne.mockReset())

  it('reads the advert by id, with a short limit, and returns its public view', async () => {
    findOne.mockResolvedValue(doc('1111111'))
    const view = await facebookItemForFicha(url('1111111'))
    expect(view?.status).toBe('ok')
    expect(view?.photos).toHaveLength(2)
    const [filter, options] = findOne.mock.calls[0]!
    expect(filter).toEqual({ id: '1111111' })
    expect(options.maxTimeMS).toBeLessThanOrEqual(1_500)
  })

  it('never fails the page: a slow or broken read is null, an unread advert is pending', async () => {
    findOne.mockRejectedValueOnce(new Error('operation exceeded time limit'))
    expect(await facebookItemForFicha(url('1111111'))).toBeNull()
    findOne.mockResolvedValueOnce(null)
    expect((await facebookItemForFicha(url('1111111')))?.status).toBe('pending')
  })

  it('carries the publication day, also before the advert page is read, and never fails for it', async () => {
    dates.mockResolvedValueOnce([{ id: '1111111', publishedAt: '2026-10-05T14:00:00.000Z' }])
    findOne.mockResolvedValue(null)
    expect(await facebookItemForFicha(url('1111111'))).toMatchObject({
      status: 'pending',
      publishedAt: '2026-10-05T14:00:00.000Z',
    })
    dates.mockRejectedValueOnce(new Error('operation exceeded time limit'))
    findOne.mockResolvedValue(doc('1111111'))
    expect(await facebookItemForFicha(url('1111111'))).toMatchObject({
      status: 'ok',
      publishedAt: null,
    })
  })

  it('does not touch the database for an advert of another portal', async () => {
    expect(await facebookItemForFicha('https://auto.mercadolibre.com.uy/MLU-1')).toBeNull()
    expect(await facebookItemForFicha(null)).toBeNull()
    expect(findOne).not.toHaveBeenCalled()
  })
})

describe('useFacebookItem with what the page already received', () => {
  const request = vi.fn()
  vi.stubGlobal('computed', vue.computed)
  vi.stubGlobal('watch', vue.watch)
  vi.stubGlobal('shallowReactive', vue.shallowReactive)
  vi.stubGlobal('$fetch', request)
  afterAll(() => vi.unstubAllGlobals())
  beforeEach(() => request.mockReset())

  const view = (status: FacebookItemView['status']): FacebookItemView => ({
    status,
    state: null,
    photos: [],
    description: null,
    condition: null,
    brand: null,
    publishedAt: null,
    readAt: null,
  })
  const use = async (id: string, served?: () => FacebookItemView | null | undefined) => {
    const { useFacebookItem } = await import('../../composables/useFacebookItem')
    return useFacebookItem(
      () => url(id),
      () => true,
      served
    )
  }

  it.each(['ok', 'gone'] as const)('uses a %s item at once and asks nothing', async status => {
    const item = await use('2222222', () => view(status))
    expect(item.value?.status).toBe(status)
    expect(request).not.toHaveBeenCalled()
  })

  // The request is what puts an unread advert first in the job's queue.
  it.each([
    ['3333333', view('pending')],
    ['4444444', null],
    ['5555555', undefined],
  ] as const)('asks from the browser when the server had nothing (%s)', async (id, served) => {
    let answer = (_: FacebookItemView) => {}
    request.mockReturnValue(new Promise<FacebookItemView>(resolve => (answer = resolve)))
    const item = await use(id, () => served)
    expect(item.value).toBeNull()
    expect(request).toHaveBeenCalledTimes(1)
    answer(view('ok'))
    await vi.waitFor(() => expect(item.value?.status).toBe('ok'))
  })

  it('asks when the reader steps to an advert that was not read', async () => {
    const served = vue.ref<FacebookItemView | null>(view('ok'))
    const id = vue.ref('6666666')
    const { useFacebookItem } = await import('../../composables/useFacebookItem')
    request.mockResolvedValue(view('pending'))
    const item = useFacebookItem(
      () => url(id.value),
      () => true,
      () => served.value
    )
    id.value = '7777777'
    served.value = view('pending')
    await vue.nextTick()
    // Never the previous advert's: nothing yet, or its own «pending» view with the publication day.
    expect(item.value?.status ?? 'pending').toBe('pending')
    expect(request).toHaveBeenCalledWith('/api/facebook/aviso/7777777', { retry: 0 })
  })
})

describe('the three listing pages', () => {
  it.each([
    '../../pages/autos-usados-uruguay/[key].vue',
    '../../pages/motos-usadas-uruguay/aviso/[key].vue',
    '../../pages/computadoras-usadas-uruguay/aviso/[slug].vue',
  ])('%s starts from the photos that came with the advert', path => {
    const source = readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8')
    expect(source).toMatch(/useFacebookItem\([^;]*?\(\) => data\.value\?\.facebook\s*\)/)
  })
})
