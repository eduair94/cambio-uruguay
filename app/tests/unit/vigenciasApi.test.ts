import * as h3 from 'h3'
import { afterEach, expect, it, vi } from 'vitest'
import { applyCostOverrides, baselineCosts } from '../../server/utils/costsMerge'
import { uyFiguresFallback, withDatedFigures } from '../../server/utils/uyFiguresFallback'
import { transportProjectPrices } from '../../server/utils/transportSnapshot'
import { COST_MODEL, SALARY_REFERENCE } from '../../utils/costOfLiving'

const antes = new Date('2027-01-01T02:59:59Z')
const enero = new Date('2027-01-01T03:00:00Z')
const julio = new Date('2027-07-01T03:00:00Z')
const anterior = {
  figures: { boletoStm: 52, salarioMinimo: 25383, rentMono: 20000 },
  updated: ['boletoStm', 'salarioMinimo', 'rentMono'],
  asOf: antes.toISOString(),
  sources: [],
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.resetModules()
})

it('el mismo proceso cambia de salario y de boleto aunque el job todavía traiga los anteriores', () => {
  vi.useFakeTimers()
  vi.setSystemTime(antes)
  expect(COST_MODEL.transportPerAdult).toBe(2300)
  expect(SALARY_REFERENCE.minimoNacional).toBe(25383)
  expect(applyCostOverrides(anterior).model.transportPerAdult).toBe(2300)
  expect(baselineCosts().salary.minimoNacional).toBe(25383)
  vi.setSystemTime(enero)
  expect(COST_MODEL.transportPerAdult).toBe(2400)
  expect(SALARY_REFERENCE.minimoNacional).toBe(26300)
  const out = applyCostOverrides(anterior)
  expect(out.salary.minimoNacional).toBe(26300)
  expect(out.model.transportPerAdult).toBe(2400)
  expect(out.model.rentMontevideo.monoambiente).toBe(20000)
  expect(out.asOf).toBe(anterior.asOf)
  expect(out.updated).toEqual(['rentMono'])
  expect(baselineCosts().salary.minimoNacional).toBe(26300)
  vi.setSystemTime(julio)
  expect(SALARY_REFERENCE.minimoNacional).toBe(27150)
  expect(applyCostOverrides(anterior).salary.minimoNacional).toBe(27150)
  expect(baselineCosts().salary.minimoNacional).toBe(27150)
  expect(anterior.figures.salarioMinimo).toBe(25383)
})

it('un relevamiento más alto no baja y los demás campos quedan como estaban', () => {
  vi.useFakeTimers()
  vi.setSystemTime(enero)
  const out = applyCostOverrides({ ...anterior, figures: { boletoStm: 60, salarioMinimo: 28000 } })
  expect(out.salary.minimoNacional).toBe(28000)
  expect(out.model.transportPerAdult).toBe(2600)
})

it('no adelanta los escalones ya anunciados si el relevamiento trae el dato futuro', () => {
  const futuro = { ...anterior, figures: { boletoStm: 54.5, salarioMinimo: 27150 } }
  expect(applyCostOverrides(futuro, antes).salary.minimoNacional).toBe(25383)
  expect(applyCostOverrides(futuro, antes).model.transportPerAdult).toBe(2300)
  expect(applyCostOverrides(futuro, enero).salary.minimoNacional).toBe(26300)
})

it('sin datos del job usa la vigencia pedida, incluyendo los 44 viajes mensuales', () => {
  expect(applyCostOverrides(null, julio).salary.minimoNacional).toBe(27150)
  expect(applyCostOverrides(null, enero).model.transportPerAdult).toBe(2400)
})

it.each([54, 54.5, 55])('las tres lecturas descartan el boleto futuro de %s', boletoStm => {
  const live = { ...uyFiguresFallback(antes), boletoStm, salarioMinimo: 26300 }
  const prices = transportProjectPrices({ busFareUyu: boletoStm }, antes)
  expect(prices.prices.busFareUyu).toBe(52)
  expect(withDatedFigures(live, antes)).toMatchObject({ boletoStm: 52, salarioMinimo: 25383 })
  expect(applyCostOverrides({ ...anterior, figures: live }, antes).model.transportPerAdult).toBe(
    2300
  )
})

it('normaliza importes de documentos antiguos antes de comparar y mostrar', () => {
  const live = { ...uyFiguresFallback(antes), boletoStm: '54.5', salarioMinimo: '26300' }
  expect(withDatedFigures(live as never, antes)).toMatchObject({
    boletoStm: 52,
    salarioMinimo: 25383,
  })
  expect(withDatedFigures(live as never, enero)).toMatchObject({
    boletoStm: 54.5,
    salarioMinimo: 26300,
  })
  const mayor = { ...live, boletoStm: '60', salarioMinimo: '28000' }
  expect(withDatedFigures(mayor as never, enero)).toMatchObject({
    boletoStm: 60,
    salarioMinimo: 28000,
  })
  expect(transportProjectPrices({ busFareUyu: 60 }, enero).prices.busFareUyu).toBe(60)
})

const mongo = vi.hoisted(() => vi.fn())
vi.mock('../../server/utils/db', () => ({ connectDb: async () => {} }))
vi.mock('../../server/models/TransportSnapshot', () => ({
  TransportSnapshotModel: { findOne: () => ({ select: () => ({ lean: mongo }) }) },
}))

// Se conserva la lectura por clave, incluso entre pedidos concurrentes. Los handlers,
// la proyección y las cabeceras HTTP corren como en el servidor.
async function routes() {
  const cache = (read: h3.EventHandler, options: { getKey: (e: h3.H3Event) => string }) => {
    const entries = new Map<string, Promise<unknown>>()
    return h3.eventHandler(event => {
      const key = options.getKey(event)
      if (!entries.has(key)) entries.set(key, Promise.resolve(read(event)))
      return entries.get(key)
    })
  }
  vi.stubGlobal('defineCachedFunction', cache)
  vi.stubGlobal('defineCachedEventHandler', cache)
  vi.stubGlobal('defineEventHandler', h3.defineEventHandler)
  vi.stubGlobal('getQuery', h3.getQuery)
  vi.stubGlobal('setResponseStatus', h3.setResponseStatus)
  vi.stubGlobal('setResponseHeader', h3.setResponseHeader)
  vi.stubGlobal('createError', h3.createError)
  vi.stubGlobal('useRuntimeConfig', () => ({ apiBaseServer: '' }))
  const fetch = vi.fn(async (path: string): Promise<unknown> => {
    if (path === '/uy-figures') return { ...uyFiguresFallback(antes), bpc: 7100 }
    if (path === '/cost-of-living') return anterior
    return null
  })
  vi.stubGlobal('$fetch', fetch)
  mongo.mockReset().mockResolvedValue({
    prices: {
      busFareUyu: 52,
      naftaSuper95PerLitreUyu: 88,
      sources: { boleto: { label: 'STM', asOf: '2026-01-05' } },
      vehiclePriceUyu: { auto: { medianUyu: 400000 } },
    },
    zones: [
      { slug: 'a', name: 'A' },
      { slug: 'b', name: 'B' },
    ],
    routes: [[0, 1, 0, 5000, 600]],
  })
  const app = h3.createApp()
  app.use('/uy', (await import('../../server/api/uy-figures.get')).default)
  app.use('/costs', (await import('../../server/api/cost-of-living.get')).default)
  app.use('/bus', (await import('../../server/api/transporte/comparador.get')).default)
  const serve = h3.toWebHandler(app)
  const get = (path: string, headers?: HeadersInit) =>
    serve(new Request('https://test.invalid' + path, { headers }))
  return { get, fetch }
}

it('tolera informes antiguos sin una lista de actualizaciones válida', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: enero })
  const { get, fetch } = await routes()
  fetch.mockResolvedValueOnce({ ...uyFiguresFallback(antes), bpc: 7100, updated: 'salarioMinimo' })
  const response = await get('/uy')
  expect(response.status).toBe(200)
  expect(await response.json()).toMatchObject({ bpc: 7100, salarioMinimo: 26300, updated: [] })
  fetch.mockResolvedValueOnce({ ...anterior, updated: {} })
  const costs = await get('/costs')
  expect(costs.status).toBe(200)
  expect((await costs.json()).model.transportPerAdult).toBe(2400)
})

it('no extiende una lectura vencida al revalidar ni cruza el último milisegundo', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: enero.getTime() - 1 })
  const { get } = await routes()
  const old = await get('/uy')
  expect(old.headers.get('cache-control')).toMatch(/max-age=0\b/)
  expect(old.headers.get('cache-control')).not.toContain('s-maxage')
  const headers = {
    'if-modified-since': old.headers.get('last-modified')!,
    'if-none-match': old.headers.get('etag')!,
  }
  vi.setSystemTime(enero)
  const fresh = await get('/uy', headers)
  expect(fresh.status).toBe(200)
  expect((await fresh.json()).boletoStm).toBe(54.5)
  expect((await get('/uy', { 'if-modified-since': headers['if-modified-since'] })).status).toBe(200)
  vi.setSystemTime(enero.getTime() + 3600000)
  const revalidated = await get('/uy', { 'if-none-match': fresh.headers.get('etag')! })
  expect(revalidated.status).toBe(304)
  expect(revalidated.headers.get('cache-control')).toMatch(/max-age=0\b/)
})

it.each([
  [enero, 26300, 54.5],
  [julio, 27150, 54.5],
] as const)(
  'revalida a las %s sin perder los demás datos si fallan las fuentes',
  async (start, salary, fare) => {
    vi.useFakeTimers({ toFake: ['Date'], now: start.getTime() - 1000 })
    const { get, fetch } = await routes()
    const paths = ['/uy', '/costs', '/bus?desde=a&hasta=b']
    const before = await Promise.all(paths.map(path => get(path)))
    const old = await Promise.all(before.map(r => r.json()))
    expect(old[0].salarioMinimo).toBe(start === enero ? 25383 : 26300)
    expect(old[2].prices.busFareUyu).toBe(start === enero ? 52 : 54.5)
    fetch.mockRejectedValue(new Error('sin conexión'))
    mongo.mockRejectedValue(new Error('sin conexión'))
    vi.setSystemTime(start)
    const after = await Promise.all(
      paths.map((path, i) =>
        get(
          path,
          start === julio && i === 2 ? {} : { 'if-none-match': before[i]!.headers.get('etag')! }
        )
      )
    )
    const [uy, costs, bus] = await Promise.all(after.map(r => r.json()))
    expect(uy).toMatchObject({ salarioMinimo: salary, boletoStm: fare, bpc: 7100 })
    expect(costs.model).toMatchObject({
      transportPerAdult: 2400,
      rentMontevideo: { monoambiente: 20000 },
    })
    expect(costs.salary.minimoNacional).toBe(salary)
    expect(bus.prices).toMatchObject({
      busFareUyu: fare,
      vehiclePriceUyu: { auto: { referenceUyu: 400000 } },
    })
    expect(bus.priceSources[0].asOf).toBe('2027-01-01')
    expect(bus.pair.to.slug).toBe('b')
    expect(mongo).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledTimes(4)
    for (const r of before) expect(r.headers.get('cache-control')).toMatch(/max-age=1\b/)
    expect((await get('/uy', { 'if-none-match': after[0]!.headers.get('etag')! })).status).toBe(304)
  }
)

it('resuelve una lectura que cruza medianoche y conserva separados los pares de zonas', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: antes })
  const { get, fetch } = await routes()
  let release!: () => void
  const waiting = new Promise<void>(resolve => {
    release = resolve
  })
  fetch.mockImplementationOnce(async () => {
    await waiting
    return anterior
  })
  const requests = [get('/costs'), get('/costs')]
  await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(3))
  vi.setSystemTime(enero)
  release()
  for (const response of await Promise.all(requests)) {
    expect((await response.json()).salary.minimoNacional).toBe(26300)
  }
  expect(fetch).toHaveBeenCalledTimes(3)
  expect((await (await get('/bus?desde=a&hasta=b')).json()).pair.to.slug).toBe('b')
  expect((await (await get('/bus?desde=b&hasta=a')).json()).pair.to.slug).toBe('a')
  mongo.mockRejectedValue(new Error('sin conexión'))
  const empty = await get('/bus')
  expect(empty.headers.get('cache-control')).toBe('no-store')
  expect((await empty.json()).prices.busFareUyu).toBe(54.5)
})
