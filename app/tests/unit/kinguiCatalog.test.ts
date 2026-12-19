// El cargador del snapshot de Tengui (`kinguisnapshots`): tiene su propio reloj y nunca lanza.
//
// Lo que se prueba es la degradación: una base que no contesta no puede borrar lo que ya se había
// leído, y un snapshot viejo se sigue usando un tiempo (diciéndolo) antes de dejar de usarse.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { findOne, connectDb } = vi.hoisted(() => ({
  findOne: vi.fn(),
  connectDb: vi.fn(async () => undefined),
}))

vi.mock('../../server/utils/db', () => ({ connectDb }))
vi.mock('../../server/models/KinguiSnapshot', () => ({ KinguiSnapshotModel: { findOne } }))

const NOW = Date.parse('2026-12-19T12:00:00Z')
const daysAgo = (days: number) => new Date(NOW - days * 86_400_000)

const doc = (generatedAt: Date) => ({
  generatedAt,
  data: {
    brands: [{ id: 'kingui-a', name: 'A', offers: [], points: [] }],
    products: [{ id: 'p', bankId: 'itau', name: 'P', network: null, level: null, kind: 'credito' }],
  },
})
const answers = (value: unknown) => ({ lean: () => ({ maxTimeMS: async () => value }) })
const fails = () => ({
  lean: () => ({ maxTimeMS: async () => Promise.reject(new Error('timeout')) }),
})

async function load() {
  vi.resetModules()
  return await import('../../server/utils/kinguiCatalog')
}

beforeEach(() => {
  findOne.mockReset()
  connectDb.mockClear()
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})

describe('estado según la edad del snapshot', () => {
  it('del día: ok; pasados 3 días: atrasado; pasados 14: vencido; sin fecha: falta', async () => {
    const { kinguiStateFor } = await load()
    const at = (days: number) => daysAgo(days).toISOString()
    expect(kinguiStateFor(at(0.5), NOW)).toBe('ok')
    expect(kinguiStateFor(at(2.9), NOW)).toBe('ok')
    expect(kinguiStateFor(at(3.1), NOW)).toBe('stale')
    expect(kinguiStateFor(at(13.9), NOW)).toBe('stale')
    expect(kinguiStateFor(at(14.1), NOW)).toBe('expired')
    expect(kinguiStateFor(null, NOW)).toBe('missing')
    expect(kinguiStateFor('no es una fecha', NOW)).toBe('missing')
  })
})

describe('getKinguiSource', () => {
  it('lee el snapshot una vez y lo sirve de memoria', async () => {
    findOne.mockReturnValue(answers(doc(daysAgo(0.3))))
    const { getKinguiSource } = await load()
    const first = await getKinguiSource()
    expect(first.state).toBe('ok')
    expect(first.data?.brands).toHaveLength(1)
    expect(first.data?.products).toHaveLength(1)
    expect(first.generatedAt).toBe(daysAgo(0.3).toISOString())
    await getKinguiSource()
    expect(findOne).toHaveBeenCalledTimes(1)
  })

  it('no trae la copia cruda del registro de origen (la mitad del documento)', async () => {
    findOne.mockReturnValue(answers(doc(daysAgo(0.3))))
    const { getKinguiSource } = await load()
    await getKinguiSource()
    const [filter, projection] = findOne.mock.calls[0]!
    expect(filter).toEqual({ key: 'latest' })
    expect(projection['data.brands.offers']).toBe(1)
    expect(projection['data.brands.bankosBrandId']).toBe(1)
    expect(Object.keys(projection).some(field => field.includes('raw'))).toBe(false)
    expect(projection.data).toBeUndefined()
  })

  it('dos pedidos a la vez hacen UNA lectura', async () => {
    findOne.mockReturnValue(answers(doc(daysAgo(0.3))))
    const { getKinguiSource } = await load()
    await Promise.all([getKinguiSource(), getKinguiSource(), getKinguiSource()])
    expect(findOne).toHaveBeenCalledTimes(1)
  })

  it('un snapshot atrasado se sigue usando, y se dice', async () => {
    findOne.mockReturnValue(answers(doc(daysAgo(5))))
    const { getKinguiSource } = await load()
    const source = await getKinguiSource()
    expect(source.state).toBe('stale')
    expect(source.data).not.toBeNull()
  })

  it('un snapshot vencido no se usa', async () => {
    findOne.mockReturnValue(answers(doc(daysAgo(20))))
    const { getKinguiSource } = await load()
    const source = await getKinguiSource()
    expect(source.state).toBe('expired')
    expect(source.data).toBeNull()
    expect(source.generatedAt).toBe(daysAgo(20).toISOString())
  })

  it('sin documento, o con uno vacío: falta', async () => {
    findOne.mockReturnValue(answers(null))
    const empty = await (await load()).getKinguiSource()
    expect(empty).toEqual({ data: null, state: 'missing', generatedAt: null })
    findOne.mockReturnValue(answers({ generatedAt: daysAgo(0), data: { brands: [] } }))
    const thin = await (await load()).getKinguiSource()
    expect(thin.state).toBe('missing')
  })

  it('la base no contesta y no hay lectura anterior: error, sin lanzar', async () => {
    findOne.mockReturnValue(fails())
    const { getKinguiSource } = await load()
    await expect(getKinguiSource()).resolves.toEqual({
      data: null,
      state: 'error',
      generatedAt: null,
    })
  })

  it('la base deja de contestar: se sigue sirviendo la última lectura buena y se reintenta pronto', async () => {
    findOne.mockReturnValue(answers(doc(daysAgo(0.3))))
    const { getKinguiSource } = await load()
    await getKinguiSource()

    findOne.mockReturnValue(fails())
    vi.setSystemTime(NOW + 31 * 60_000)
    const kept = await getKinguiSource()
    expect(kept.state).toBe('ok')
    expect(kept.data?.brands).toHaveLength(1)
    expect(findOne).toHaveBeenCalledTimes(2)

    // A los 5 minutos vuelve a probar, y cuando la base contesta toma lo nuevo.
    findOne.mockReturnValue(answers(doc(new Date(NOW + 30 * 60_000))))
    vi.setSystemTime(NOW + 37 * 60_000)
    const fresh = await getKinguiSource()
    expect(findOne).toHaveBeenCalledTimes(3)
    expect(fresh.generatedAt).toBe(new Date(NOW + 30 * 60_000).toISOString())
  })

  it('una lectura buena que envejece sin poder releerse termina venciendo', async () => {
    findOne.mockReturnValue(answers(doc(daysAgo(13.5))))
    const { getKinguiSource } = await load()
    expect((await getKinguiSource()).state).toBe('stale')
    findOne.mockReturnValue(fails())
    vi.setSystemTime(NOW + 86_400_000)
    const later = await getKinguiSource()
    expect(later.state).toBe('expired')
    expect(later.data).toBeNull()
  })
})

// El bloque de tarjetas del exterior viaja crudo, con el mismo reloj que el resto del snapshot.
describe('el bloque de tarjetas emitidas en el exterior', () => {
  const FOREIGN = { productos: [{ id: 'scotia-extranjera' }], comercios: [{ id: 'm1' }] }
  const withForeign = (generatedAt: Date) => {
    const base = doc(generatedAt)
    return { ...base, data: { ...base.data, foreignProducts: FOREIGN } }
  }

  it('se pide en la proyección y se devuelve como lo guardó el job', async () => {
    findOne.mockReturnValue(answers(withForeign(daysAgo(0.3))))
    const source = await (await load()).getKinguiSource()
    expect(findOne.mock.calls[0]![1]['data.foreignProducts']).toBe(1)
    expect(source.foreign).toEqual(FOREIGN)
  })

  it('un snapshot sin el bloque lo deja en null, sin romper el resto', async () => {
    findOne.mockReturnValue(answers(doc(daysAgo(0.3))))
    const source = await (await load()).getKinguiSource()
    expect(source.state).toBe('ok')
    expect(source.foreign).toBeNull()
  })

  it('vence junto con el snapshot, también cuando envejece sin poder releerse', async () => {
    findOne.mockReturnValue(answers(withForeign(daysAgo(20))))
    expect((await (await load()).getKinguiSource()).foreign).toBeNull()

    findOne.mockReturnValue(answers(withForeign(daysAgo(13.5))))
    const { getKinguiSource } = await load()
    expect((await getKinguiSource()).foreign).toEqual(FOREIGN)
    findOne.mockReturnValue(fails())
    vi.setSystemTime(NOW + 86_400_000)
    expect((await getKinguiSource()).foreign).toBeNull()
  })

  it('la base deja de contestar: se sigue sirviendo el último bloque bueno', async () => {
    findOne.mockReturnValue(answers(withForeign(daysAgo(0.3))))
    const { getKinguiSource } = await load()
    await getKinguiSource()
    findOne.mockReturnValue(fails())
    vi.setSystemTime(NOW + 3_600_000)
    expect((await getKinguiSource()).foreign).toEqual(FOREIGN)
  })
})
