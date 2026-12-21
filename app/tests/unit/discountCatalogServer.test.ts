// El lado servidor del catálogo de dos fuentes: el cargador que las junta, las listas por local y
// el índice de páginas de marca.
//
// Tres cosas que no se ven hasta que fallan en producción:
// - una fuente caída no puede tapar a la otra ni dejar el buscador sin nada;
// - un beneficio «sólo en Maldonado» no puede aparecer en el local de Montevideo;
// - la segunda fuente suma cobertura, no URLs: qué marcas tienen página (y con qué slug) lo sigue
//   decidiendo Bankos solo.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  mergeDiscountSources,
  type CatalogData,
  type KinguiData,
} from '../../utils/discountCatalog'

const { findOne, connectDb, getKinguiSource } = vi.hoisted(() => ({
  findOne: vi.fn(),
  connectDb: vi.fn(async () => undefined),
  getKinguiSource: vi.fn(),
}))

vi.mock('../../server/utils/db', () => ({ connectDb }))
vi.mock('../../server/models/BankosSnapshot', () => ({ BankosSnapshotModel: { findOne } }))
vi.mock('../../server/utils/kinguiCatalog', () => ({ getKinguiSource }))

const TODAY = '2026-12-19'
const ALL_DAYS = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom']

/** Bankos con una cadena de cuatro locales (tiene página) y un comercio de un local (no tiene). */
function bankos(): CatalogData {
  const locations: CatalogData['locations'] = {}
  const chain: string[] = []
  for (let i = 0; i < 4; i++) {
    const id = `cadena-${i}`
    chain.push(id)
    locations[id] = {
      locationId: id,
      brandId: 'cadena',
      location: { coordinates: [-56.1 - i * 0.05, -34.9] },
    }
  }
  locations['solo-0'] = {
    locationId: 'solo-0',
    brandId: 'solo',
    location: { coordinates: [-56.3, -34.85] },
  }
  return {
    brands: {
      cadena: { brandId: 'cadena', name: 'Cadena', categories: ['Mercados'], keywords: [] },
      solo: { brandId: 'solo', name: 'Solo', categories: ['Moda'], keywords: [] },
    },
    locations,
    bankBrands: {
      itau: {
        cadena: {
          creditDescription: '15% con crédito Itaú',
          debitDescription: null,
          hasCredit: true,
          hasDebit: false,
          availableDays: null,
        },
        solo: {
          creditDescription: '10% con crédito Itaú',
          debitDescription: null,
          hasCredit: true,
          hasDebit: false,
          availableDays: null,
        },
      },
    },
    brandLocations: { cadena: chain, solo: ['solo-0'] },
  }
}

const offer = (over: Record<string, unknown> = {}) => ({
  sourceId: 'brou:promo',
  bankId: 'brou',
  percentage: 20,
  extra: null,
  cardLabel: 'BROU',
  text: '20% con crédito BROU',
  days: ALL_DAYS,
  startsAt: null,
  endsAt: null,
  branchScope: null as string | null,
  termsUrl: null,
  conditions: [],
  levels: [],
  history: [],
  ...over,
})

const MVD = {
  address: 'Av. Brasil 2500, 11300 Montevideo, Departamento de Montevideo',
  longitude: -56.15,
  latitude: -34.91,
}
const PDE = {
  address: 'Gorlero 800, 20100 Punta del Este, Departamento de Maldonado',
  longitude: -54.95,
  latitude: -34.96,
}

/**
 * La segunda fuente: una cadena nueva de cinco locales con dos emisores (cumpliría de sobra la
 * regla de página), que además se llama igual que una marca de Bankos; y un segundo emisor para
 * «Solo», que con eso pasaría a cumplir la regla.
 */
function kingui(): KinguiData {
  const five = Array.from({ length: 5 }, (_, i) => ({
    address: `Calle ${i}, Departamento de Salto`,
    longitude: -57.9 - i * 0.05,
    latitude: -31.4,
  }))
  const base = {
    category: 'Supermercados y mercados',
    subcategory: 'Supermercados',
    subcategories: ['Supermercados'],
    logoUrl: null,
    rating: 4.2,
    reviewCount: 80,
    priceLevel: null,
    website: null,
    instagram: null,
    firstSeenAt: '2026-12-01',
  }
  return {
    products: [],
    brands: [
      {
        ...base,
        id: 'kingui-cadena-nueva',
        name: 'Cadena',
        points: five,
        offers: [
          offer(),
          offer({ sourceId: 'oca:promo', bankId: 'oca', text: '10% con crédito OCA' }),
        ],
        bankosBrandId: null,
      },
      {
        ...base,
        id: 'kingui-solo',
        name: 'Solo',
        points: [],
        offers: [offer({ sourceId: 'brou:solo' })],
        bankosBrandId: 'solo',
      },
      {
        ...base,
        id: 'kingui-dos-ciudades',
        name: 'Dos Ciudades',
        points: [MVD, PDE],
        offers: [offer({ sourceId: 'brou:pde', branchScope: 'Maldonado' })],
        bankosBrandId: null,
      },
      {
        ...base,
        id: 'kingui-sin-mapa',
        name: 'Sin Mapa',
        points: [],
        offers: [offer({ sourceId: 'brou:sinmapa' })],
        bankosBrandId: null,
      },
    ],
  }
}

const merged = () => mergeDiscountSources(bankos(), kingui(), { today: TODAY }).data

async function load() {
  vi.resetModules()
  return await import('../../server/utils/bankos')
}

/** Lo que devuelve la API viva de Bankos: el catálogo con 100+ locales para pasar su guarda. */
function liveBankos(): CatalogData {
  const data = bankos()
  for (let i = 0; i < 120; i++) {
    const id = `relleno-${i}`
    data.locations[id] = {
      locationId: id,
      brandId: 'cadena',
      location: { coordinates: [-56, -34] },
    }
  }
  return data
}

const fetchOk = (data: unknown) =>
  vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ data }) }) as Response)
const fetchDown = () => vi.fn(async () => Promise.reject(new Error('ECONNREFUSED')))

const kinguiOk = () => ({
  data: kingui(),
  state: 'ok' as const,
  generatedAt: '2026-12-19T04:05:30.000Z',
})
const kinguiMissing = () => ({ data: null, state: 'missing' as const, generatedAt: null })

beforeEach(() => {
  findOne.mockReset()
  getKinguiSource.mockReset()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('getDiscountCatalog: dos fuentes, cada una con su estado', () => {
  it('las dos arriba: catálogo fusionado, Bankos solo aparte, y la respuesta dice de dónde salió cada mitad', async () => {
    vi.stubGlobal('fetch', fetchOk(liveBankos()))
    getKinguiSource.mockResolvedValue(kinguiOk())
    const { getDiscountCatalog } = await load()
    const result = await getDiscountCatalog()
    expect(result.catalog.data.brands['kingui-cadena-nueva']).toBeDefined()
    expect(result.bankosData.brands['kingui-cadena-nueva']).toBeUndefined()
    expect(result.catalog.data).not.toBe(result.bankosData)
    expect(result.sources.bankos.state).toBe('live')
    expect(result.sources.kingui).toEqual({ state: 'ok', generatedAt: '2026-12-19T04:05:30.000Z' })
    expect(result.stats.newBrands).toBe(3)
  })

  it('la fusión se paga una vez: dos pedidos devuelven el mismo objeto (los índices memoizados valen)', async () => {
    vi.stubGlobal('fetch', fetchOk(liveBankos()))
    getKinguiSource.mockResolvedValue(kinguiOk())
    const { getDiscountCatalog } = await load()
    const a = await getDiscountCatalog()
    const b = await getDiscountCatalog()
    expect(b.catalog.data).toBe(a.catalog.data)
    expect(b.bankosData).toBe(a.bankosData)
  })

  it('un snapshot nuevo de la segunda fuente rehace la fusión', async () => {
    vi.stubGlobal('fetch', fetchOk(liveBankos()))
    getKinguiSource.mockResolvedValue(kinguiOk())
    const { getDiscountCatalog } = await load()
    const a = await getDiscountCatalog()
    getKinguiSource.mockResolvedValue({ ...kinguiOk(), generatedAt: '2026-12-20T04:05:30.000Z' })
    const b = await getDiscountCatalog()
    expect(b.catalog.data).not.toBe(a.catalog.data)
    expect(b.bankosData).toBe(a.bankosData)
  })

  it('sin la segunda fuente: exactamente el catálogo de Bankos, y se dice que falta', async () => {
    vi.stubGlobal('fetch', fetchOk(liveBankos()))
    getKinguiSource.mockResolvedValue(kinguiMissing())
    const { getDiscountCatalog, getRawCatalog } = await load()
    const result = await getDiscountCatalog()
    const raw = await getRawCatalog()
    expect(result.catalog.data).toBe(raw.catalog.data)
    expect(result.bankosData).toBe(raw.catalog.data)
    expect(result.sources.kingui.state).toBe('missing')
    expect(result.stats.newBrands).toBe(0)
  })

  it('Bankos vivo caído: sigue con su respaldo y con la segunda fuente', async () => {
    vi.stubGlobal('fetch', fetchDown())
    findOne.mockReturnValue({
      lean: async () => ({ data: bankos(), generatedAt: new Date('2026-12-18T08:33:00Z') }),
    })
    getKinguiSource.mockResolvedValue(kinguiOk())
    const { getDiscountCatalog } = await load()
    const result = await getDiscountCatalog()
    expect(result.source).toBe('snapshot')
    expect(result.sources.bankos).toEqual({
      state: 'snapshot',
      generatedAt: '2026-12-18T08:33:00.000Z',
    })
    expect(result.catalog.data.brands.cadena).toBeDefined()
    expect(result.catalog.data.brands['kingui-cadena-nueva']).toBeDefined()
  })

  it('Bankos caído del todo: queda lo que publica la otra fuente, y se dice que Bankos falta', async () => {
    vi.stubGlobal('fetch', fetchDown())
    findOne.mockReturnValue({ lean: async () => null })
    getKinguiSource.mockResolvedValue(kinguiOk())
    const { getDiscountCatalog } = await load()
    const result = await getDiscountCatalog()
    expect(result.sources.bankos).toEqual({ state: 'down', generatedAt: null })
    expect(result.catalog.data.brands['kingui-cadena-nueva']).toBeDefined()
    // La marca que el job cruzó con Bankos conserva SU id de Bankos: el día que Bankos vuelve,
    // favoritos y enlaces siguen apuntando a lo mismo.
    expect(result.catalog.data.brands.solo).toMatchObject({ name: 'Solo', source: 'kingui' })
    expect(Object.keys(result.bankosData.brands)).toEqual([])
  })

  it('las dos caídas: falla, como antes — no se inventa un catálogo vacío', async () => {
    vi.stubGlobal('fetch', fetchDown())
    findOne.mockReturnValue({ lean: async () => null })
    getKinguiSource.mockResolvedValue({ data: null, state: 'error', generatedAt: null })
    const { getDiscountCatalog } = await load()
    await expect(getDiscountCatalog()).rejects.toThrow(/Bankos unavailable/)
  })

  it('getRawCatalog sigue siendo Bankos solo (lo leen los avisos de descuentos nuevos)', async () => {
    vi.stubGlobal('fetch', fetchOk(liveBankos()))
    getKinguiSource.mockResolvedValue(kinguiOk())
    const { getDiscountCatalog, getRawCatalog } = await load()
    await getDiscountCatalog()
    const raw = await getRawCatalog()
    expect(raw.catalog.data.brands['kingui-cadena-nueva']).toBeUndefined()
    expect(raw.catalog.data.bankBrands.brou).toBeUndefined()
    expect(JSON.stringify(raw.catalog.data)).not.toContain('kingui')
  })

  it('el día que decide la vigencia es el de Montevideo, no el del servidor', async () => {
    const { montevideoToday } = await load()
    // 01:30 UTC del 20 son las 22:30 del 19 en Montevideo.
    expect(montevideoToday(new Date('2026-12-20T01:30:00Z'))).toBe('2026-12-19')
    expect(montevideoToday(new Date('2026-12-20T03:30:00Z'))).toBe('2026-12-20')
  })
})

// Medido el 19/12/2026: tres de cinco deploys fallaron el chequeo de salud con los dos procesos al
// 110 % de CPU y el heap en su tope. Cada pedido que llegaba con la caché vencida bajaba el catálogo
// entero por su cuenta y rehacía la fusión sobre SU copia; con una ráfaga de rastreadores eran
// decenas de copias vivas a la vez, después de cada reinicio y cada 30 minutos.
describe('getRawCatalog: una sola lectura para todos los que esperan', () => {
  /** Una API viva que contesta recién cuando el test la suelta, y cuenta cuántas veces la llaman. */
  function slowLive() {
    const releases: Array<() => void> = []
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>(resolve => {
          releases.push(() =>
            resolve({
              ok: true,
              status: 200,
              json: async () => ({ data: liveBankos() }),
            } as Response)
          )
        })
    )
    return { fetchMock, releaseAll: () => releases.splice(0).forEach(release => release()) }
  }
  const flush = () => new Promise(resolve => setImmediate(resolve))

  it('cinco pedidos con la caché vacía: una llamada a Bankos y el mismo objeto para los cinco', async () => {
    const { fetchMock, releaseAll } = slowLive()
    vi.stubGlobal('fetch', fetchMock)
    const { getRawCatalog } = await load()
    const waiting = Array.from({ length: 5 }, () => getRawCatalog())
    await flush()
    releaseAll()
    const results = await Promise.all(waiting)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    for (const result of results) expect(result.catalog).toBe(results[0]!.catalog)
  })

  it('cinco pedidos del catálogo unido: una sola fusión', async () => {
    const { fetchMock, releaseAll } = slowLive()
    vi.stubGlobal('fetch', fetchMock)
    getKinguiSource.mockResolvedValue(kinguiOk())
    const { getDiscountCatalog } = await load()
    const waiting = Array.from({ length: 5 }, () => getDiscountCatalog())
    await flush()
    releaseAll()
    const results = await Promise.all(waiting)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    for (const result of results) expect(result.catalog.data).toBe(results[0]!.catalog.data)
  })

  it('caché vencida: se sirve lo que hay sin esperar a Bankos, y se renueva una sola vez por detrás', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-19T10:00:00Z'))
    vi.stubGlobal('fetch', fetchOk(liveBankos()))
    const { getRawCatalog } = await load()
    const first = await getRawCatalog()

    vi.setSystemTime(new Date('2026-12-19T10:31:00Z'))
    const { fetchMock, releaseAll } = slowLive()
    vi.stubGlobal('fetch', fetchMock)
    // Bankos todavía no contestó: los tres pedidos vuelven igual, con el catálogo anterior.
    const stale = await Promise.all([getRawCatalog(), getRawCatalog(), getRawCatalog()])
    for (const result of stale) expect(result.catalog).toBe(first.catalog)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    releaseAll()
    await flush()
    await flush()
    const fresh = await getRawCatalog()
    expect(fresh.catalog).not.toBe(first.catalog)
    expect(fresh.catalog.generatedAt).toBe('2026-12-19T10:31:00.000Z')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('Bankos vivo caído y el respaldo sin cambios: se conserva el objeto, la fusión no se rehace', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-19T10:00:00Z'))
    vi.stubGlobal('fetch', fetchDown())
    findOne.mockImplementation(() => ({
      lean: async () => ({ data: bankos(), generatedAt: new Date('2026-12-18T08:33:00Z') }),
    }))
    getKinguiSource.mockResolvedValue(kinguiOk())
    const { getDiscountCatalog } = await load()
    const first = await getDiscountCatalog()

    // A los 5 minutos se vuelve a probar la API viva; sigue caída y el respaldo es el mismo.
    vi.setSystemTime(new Date('2026-12-19T10:06:00Z'))
    await getDiscountCatalog()
    await flush()
    await flush()
    const again = await getDiscountCatalog()
    expect(findOne).toHaveBeenCalledTimes(2)
    expect(again.bankosData).toBe(first.bankosData)
    expect(again.catalog.data).toBe(first.catalog.data)
    expect(again.sources.bankos).toEqual({
      state: 'snapshot',
      generatedAt: '2026-12-18T08:33:00.000Z',
    })
  })

  it('el respaldo servido desde la memoria se sigue llamando respaldo, no «en vivo»', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-19T10:00:00Z'))
    vi.stubGlobal('fetch', fetchDown())
    findOne.mockImplementation(() => ({
      lean: async () => ({ data: bankos(), generatedAt: new Date('2026-12-18T08:33:00Z') }),
    }))
    getKinguiSource.mockResolvedValue(kinguiMissing())
    const { getRawCatalog, getDiscountCatalog } = await load()
    expect((await getRawCatalog()).source).toBe('snapshot')
    // El pedido siguiente sale de la memoria: sigue siendo el respaldo de ayer.
    expect((await getRawCatalog()).source).toBe('snapshot')
    expect((await getDiscountCatalog()).source).toBe('snapshot')
  })

  it('una lectura viva servida desde la memoria sale como «cache»', async () => {
    vi.stubGlobal('fetch', fetchOk(liveBankos()))
    const { getRawCatalog } = await load()
    expect((await getRawCatalog()).source).toBe('live')
    expect((await getRawCatalog()).source).toBe('cache')
  })

  it('Bankos vivo se cae con una lectura viva en memoria: el respaldo de ayer no la reemplaza', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-19T10:00:00Z'))
    vi.stubGlobal('fetch', fetchOk(liveBankos()))
    const { getRawCatalog } = await load()
    const first = await getRawCatalog()

    vi.setSystemTime(new Date('2026-12-19T10:31:00Z'))
    vi.stubGlobal('fetch', fetchDown())
    findOne.mockReturnValue({
      lean: async () => ({ data: bankos(), generatedAt: new Date('2026-12-18T08:33:00Z') }),
    })
    await getRawCatalog()
    await flush()
    await flush()
    const again = await getRawCatalog()
    expect(findOne).toHaveBeenCalledTimes(1)
    expect(again.catalog).toBe(first.catalog)
    expect(again.catalog.generatedAt).toBe('2026-12-19T10:00:00.000Z')
  })

  it('un respaldo más nuevo sí reemplaza al anterior', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-19T10:00:00Z'))
    vi.stubGlobal('fetch', fetchDown())
    let generatedAt = new Date('2026-12-18T08:33:00Z')
    findOne.mockImplementation(() => ({ lean: async () => ({ data: bankos(), generatedAt }) }))
    const { getRawCatalog } = await load()
    const first = await getRawCatalog()

    generatedAt = new Date('2026-12-19T08:33:00Z')
    vi.setSystemTime(new Date('2026-12-19T10:06:00Z'))
    await getRawCatalog()
    await flush()
    await flush()
    const again = await getRawCatalog()
    expect(again.catalog).not.toBe(first.catalog)
    expect(again.catalog.generatedAt).toBe('2026-12-19T08:33:00.000Z')
  })

  it('las dos lecturas de Bankos caen con un catálogo en memoria: se sigue sirviendo, y no se reintenta en cada pedido', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-19T10:00:00Z'))
    vi.stubGlobal('fetch', fetchOk(liveBankos()))
    const { getRawCatalog } = await load()
    const first = await getRawCatalog()

    vi.setSystemTime(new Date('2026-12-19T10:31:00Z'))
    const down = fetchDown()
    vi.stubGlobal('fetch', down)
    findOne.mockReturnValue({ lean: async () => null })
    await getRawCatalog()
    await flush()
    await flush()
    for (let i = 0; i < 4; i++) expect((await getRawCatalog()).catalog).toBe(first.catalog)
    expect(down).toHaveBeenCalledTimes(1)

    // Pasados los 5 minutos de espera, se vuelve a probar.
    vi.setSystemTime(new Date('2026-12-19T10:37:00Z'))
    await getRawCatalog()
    await flush()
    expect(down).toHaveBeenCalledTimes(2)
  })
})

describe('listas por local con la segunda fuente adentro', () => {
  it('los locales nuevos salen con sus ids, su fuente y el beneficio del emisor', async () => {
    const { flattenForBanks } = await load()
    const items = flattenForBanks(merged(), ['brou'])
    const chain = items.filter(i => i.brandId === 'kingui-cadena-nueva')
    expect(chain).toHaveLength(5)
    expect(chain.every(i => i.source === 'kingui' && i.locationId.startsWith('kingui-'))).toBe(true)
    expect(chain[0]!.categories).toEqual(['Mercados'])
    expect(chain[0]!.banks).toEqual([
      expect.objectContaining({
        bankId: 'brou',
        creditDescription: '20% con crédito BROU',
        debitDescription: null,
        hasCredit: true,
        hasDebit: false,
        availableDays: null,
        source: 'kingui',
      }),
    ])
  })

  it('los locales de Bankos no cambian de forma: sin `source`, con sus ids', async () => {
    const { flattenForBanks } = await load()
    const before = flattenForBanks(bankos(), ['itau'])
    const after = flattenForBanks(merged(), ['itau'])
    expect(after.map(i => i.locationId)).toEqual(before.map(i => i.locationId))
    expect(after.every(i => i.source === undefined)).toBe(true)
    expect(after.find(i => i.brandId === 'cadena')!.banks).toEqual(
      before.find(i => i.brandId === 'cadena')!.banks
    )
  })

  it('un beneficio «sólo en Maldonado» aparece en Punta del Este y NO en Montevideo', async () => {
    const { flattenForBanks, flattenForCards } = await load()
    for (const items of [
      flattenForBanks(merged(), ['brou']),
      flattenForCards(merged(), ['brou_credit']),
    ]) {
      const two = items.filter(i => i.brandId === 'kingui-dos-ciudades')
      expect(two).toHaveLength(1)
      expect(two[0]!.lng).toBe(PDE.longitude)
    }
  })

  it('un alcance que no se pudo ubicar no cae en ningún local', async () => {
    const data = mergeDiscountSources(
      bankos(),
      {
        products: [],
        brands: [
          {
            ...kingui().brands[2]!,
            offers: [offer({ sourceId: 'brou:centro', branchScope: 'Centro' })],
          },
        ],
      },
      { today: TODAY }
    ).data
    const { flattenForBanks } = await load()
    expect(
      flattenForBanks(data, ['brou']).filter(i => i.brandId === 'kingui-dos-ciudades')
    ).toEqual([])
    // Y la marca sigue en el catálogo: sólo no tiene pin.
    expect(data.bankBrands.brou!['kingui-dos-ciudades']).toBeDefined()
  })

  it('«también descuenta con…» no nombra a un emisor cuyo beneficio es de otra sucursal', async () => {
    const { flattenForBanks } = await load()
    const data = merged()
    // Itaú no descuenta «Dos Ciudades»; se lo agregamos a mano con alcance general.
    data.bankBrands.itau!['kingui-dos-ciudades'] = {
      creditDescription: '5% con crédito Itaú',
      debitDescription: null,
      hasCredit: true,
      hasDebit: false,
      availableDays: null,
      source: 'kingui',
    }
    const mvd = flattenForBanks(data, ['itau']).find(
      i => i.brandId === 'kingui-dos-ciudades' && i.lng === MVD.longitude
    )!
    expect(mvd.banks.map(b => b.bankId)).toEqual(['itau'])
    expect(mvd.otherBanks).toEqual([])
  })

  it('una marca sin coordenadas no produce ningún local (ni pin inventado)', async () => {
    const { flattenForBanks } = await load()
    expect(flattenForBanks(merged(), ['brou']).some(i => i.brandId === 'kingui-sin-mapa')).toBe(
      false
    )
  })

  it('filtrar por tarjeta sigue separando crédito de débito en los pares nuevos', async () => {
    const { flattenForCards } = await load()
    expect(
      flattenForCards(merged(), ['brou_debit']).some(i => i.brandId === 'kingui-cadena-nueva')
    ).toBe(false)
    expect(
      flattenForCards(merged(), ['brou_credit']).filter(i => i.brandId === 'kingui-cadena-nueva')
    ).toHaveLength(5)
  })
})

describe('páginas de marca: las decide Bankos solo', () => {
  it('una cadena que sólo publica la segunda fuente no recibe página, aunque cumpla la regla', async () => {
    const { bankosCatalogIndex } = await import('../../server/utils/bankosCatalogIndex')
    const base = bankos()
    const data = mergeDiscountSources(base, kingui(), { today: TODAY }).data
    const index = bankosCatalogIndex(data, base)
    expect(index.pageIndex.map(e => e.slug)).toEqual(['cadena'])
    expect(index.slugByBrand.get('kingui-cadena-nueva')).toBeUndefined()
    // Sigue en el catálogo: se lista, sólo que sin enlace a una página propia.
    expect(index.rowByBrand.get('kingui-cadena-nueva')).toMatchObject({ locations: 5 })
  })

  it('el slug de una marca indexada no cambia porque la otra fuente traiga una homónima más grande', async () => {
    const { bankosCatalogIndex } = await import('../../server/utils/bankosCatalogIndex')
    const base = bankos()
    const data = mergeDiscountSources(base, kingui(), { today: TODAY }).data
    // Con una sola vista, la homónima de 5 locales se quedaría con «cadena» y la de Bankos pasaría a
    // «cadena-cadena»: una URL indexada cambiaría sola.
    expect(bankosCatalogIndex(data, base).slugByBrand.get('cadena')).toBe('cadena')
  })

  it('un segundo emisor que agrega la otra fuente no le abre página a una marca que no la tenía', async () => {
    const { bankosCatalogIndex } = await import('../../server/utils/bankosCatalogIndex')
    const base = bankos()
    const data = mergeDiscountSources(base, kingui(), { today: TODAY }).data
    const index = bankosCatalogIndex(data, base)
    expect(
      index.rowByBrand
        .get('solo')!
        .offers.map(o => o.bankId)
        .sort()
    ).toEqual(['brou', 'itau'])
    expect(index.slugByBrand.get('solo')).toBeUndefined()
  })

  it('la página que existe muestra las dos fuentes: emisores, y de dónde sale cada uno', async () => {
    const { bankosCatalogIndex } = await import('../../server/utils/bankosCatalogIndex')
    const base = bankos()
    const withOffer: KinguiData = {
      products: [],
      brands: [
        {
          ...kingui().brands[1]!,
          id: 'kingui-cadena',
          name: 'Cadena',
          bankosBrandId: 'cadena',
          offers: [offer({ sourceId: 'brou:cadena', days: null }), offer({ bankId: 'itau' })],
        },
      ],
    }
    const data = mergeDiscountSources(base, withOffer, { today: TODAY }).data
    const index = bankosCatalogIndex(data, base)
    expect(index.pageIndex[0]).toMatchObject({ slug: 'cadena', issuers: 2, locations: 4 })
    const offers = index.offersByBrand.get('cadena')!
    expect(offers.find(o => o.bankId === 'itau')).toMatchObject({
      credit: '15% con crédito Itaú',
      source: 'both',
    })
    expect(offers.find(o => o.bankId === 'brou')).toMatchObject({
      credit: '20% con crédito BROU',
      source: 'kingui',
      daysUnconfirmed: true,
    })
  })

  it('sin la segunda fuente el índice es el de siempre', async () => {
    const { bankosCatalogIndex } = await import('../../server/utils/bankosCatalogIndex')
    const base = bankos()
    const index = bankosCatalogIndex(base)
    expect(index.pageIndex.map(e => e.slug)).toEqual(['cadena'])
    expect(index.offersByBrand.get('cadena')).toEqual([
      {
        bankId: 'itau',
        bankName: 'Itaú',
        color: expect.any(String),
        credit: '15% con crédito Itaú',
        debit: null,
        days: null,
      },
    ])
    expect(index.points.every(p => p.source === undefined)).toBe(true)
  })

  it('los locales de la otra fuente llevan su dirección en el índice (no se le pregunta a Google)', async () => {
    const { bankosCatalogIndex } = await import('../../server/utils/bankosCatalogIndex')
    const base = bankos()
    const data = mergeDiscountSources(base, kingui(), { today: TODAY }).data
    const index = bankosCatalogIndex(data, base)
    const pde = index.points.find(
      p => p.brandId === 'kingui-dos-ciudades' && p.lng === PDE.longitude
    )!
    expect(pde).toMatchObject({ source: 'kingui', sourceAddress: PDE.address })
  })
})

describe('el día sin confirmar no se convierte en «todos los días»', () => {
  it('la etiqueta de días distingue «todos» de «no se sabe»', async () => {
    const { daysLabel, issuerRows } = await import('../../utils/bankosBrandDetail')
    expect(daysLabel(null)).toBe('Todos los días')
    expect(daysLabel(null, true)).toBe('Días sin confirmar')
    expect(daysLabel([3], true)).toBe('Solo miércoles')
    const rows = issuerRows([
      {
        bankId: 'brou',
        bankName: 'BROU',
        color: '#000',
        credit: '20% con crédito BROU',
        debit: null,
        days: null,
        daysUnconfirmed: true,
      },
    ])
    expect(rows[0]!.daysLabel).toBe('Días sin confirmar')
  })
})

describe('los locales de la segunda fuente no suman páginas indexables', () => {
  it('la regla compartida por la página, la ruta y el sitemap dice que no', async () => {
    const { locationPageIndexable } = await import('../../utils/bankosSeo')
    const address = { text: 'Gorlero 800, Punta del Este', approximate: true }
    expect(locationPageIndexable({ brandSummary: 'Un café', address })).toBe(true)
    expect(locationPageIndexable({ brandSummary: 'Un café', address, source: 'kingui' })).toBe(
      false
    )
  })
})

// ── Fase B: lo que la pantalla necesita además de los locales ────────────────────────────────

/** Una marca con una oferta por niveles (crédito y débito) y otra con tope, más sus datos. */
function kinguiWithLevels(): KinguiData {
  const data = kingui()
  data.products = [
    {
      id: 'itau-credito',
      bankId: 'itau',
      name: 'Internacional',
      network: null,
      level: null,
      kind: 'credito',
    },
    {
      id: 'itau-master-black',
      bankId: 'itau',
      name: 'Mastercard Black',
      network: null,
      level: null,
      kind: 'credito',
    },
    {
      id: 'itau-pb-debito',
      bankId: 'itau',
      name: 'Visa Infinite débito',
      network: null,
      level: null,
      kind: 'debito',
    },
    {
      id: 'otro-banco-x',
      bankId: 'banco-que-no-existe',
      name: 'X',
      network: null,
      level: null,
      kind: 'credito',
    },
  ]
  data.brands.push({
    id: 'kingui-niveles',
    name: 'Niveles',
    category: 'Supermercados y mercados',
    subcategory: 'Supermercados',
    subcategories: ['Supermercados'],
    logoUrl: 'https://ajeno.workers.dev/logo.png',
    rating: 4.6,
    reviewCount: 320,
    priceLevel: 2,
    website: null,
    instagram: null,
    firstSeenAt: '2026-12-10T08:00:00.000Z',
    points: [MVD],
    offers: [
      offer({
        sourceId: 'itau:niveles',
        bankId: 'itau',
        cardLabel: 'Itaú',
        text: 'Hasta 25% con tarjetas Itaú',
        percentage: 25,
        endsAt: '2026-12-24',
        conditions: ['Tope de $500 por mes', 'No acumulable'],
        termsUrl: 'javascript:alert(1)',
        levels: [
          { products: ['itau-credito'], pct: 15 },
          { products: ['itau-master-black', 'itau-pb-debito'], pct: 25 },
        ],
      }),
    ],
    bankosBrandId: null,
  })
  // «Cadena» de Bankos (sólo crédito Itaú) con una oferta de débito en la otra fuente.
  data.brands.push({
    id: 'kingui-cadena-bankos',
    name: 'Cadena',
    category: 'Supermercados y mercados',
    subcategory: 'Supermercados',
    subcategories: ['Supermercados'],
    logoUrl: null,
    rating: null,
    reviewCount: 0,
    priceLevel: null,
    website: null,
    instagram: null,
    firstSeenAt: null,
    points: [],
    offers: [
      offer({
        sourceId: 'itau:cadena-debito',
        bankId: 'itau',
        text: '20% con débito premium',
        termsUrl: 'https://www.itau.com.uy/bases',
        levels: [{ products: ['itau-pb-debito'], pct: 20 }],
      }),
    ],
    bankosBrandId: 'cadena',
  })
  return data
}

const mergedLevels = () => mergeDiscountSources(bankos(), kinguiWithLevels(), { today: TODAY }).data

describe('marcas sin local: resultado de marca, nunca un punto en el mapa', () => {
  it('sólo aparecen si se piden, con id propio, sin coordenadas y marcadas', async () => {
    const { flattenForBanks, brandOnlyId } = await load()
    expect(flattenForBanks(merged(), ['brou']).some(i => i.brandOnly)).toBe(false)
    const rows = flattenForBanks(merged(), ['brou'], { brandOnly: true })
    const only = rows.filter(i => i.brandOnly)
    expect(only.map(i => i.brandId)).toEqual(['kingui-sin-mapa'])
    expect(only[0]).toMatchObject({
      locationId: 'kingui-brand-sin-mapa',
      brandName: 'Sin Mapa',
      lat: 0,
      lng: 0,
      source: 'kingui',
    })
    expect(only[0]!.banks.map(b => b.bankId)).toEqual(['brou'])
    expect(brandOnlyId('kingui-sin-mapa')).toBe('kingui-brand-sin-mapa')
    expect(brandOnlyId('abc123')).toBe('brand-abc123')
  })

  it('una marca con algún local no recibe además una fila de marca', async () => {
    const { flattenForBanks } = await load()
    const rows = flattenForBanks(merged(), ['brou', 'itau'], { brandOnly: true })
    const located = new Set(rows.filter(i => !i.brandOnly).map(i => i.brandId))
    for (const row of rows.filter(i => i.brandOnly)) expect(located.has(row.brandId)).toBe(false)
    // Los locales con coordenadas son exactamente los de antes.
    expect(rows.filter(i => !i.brandOnly)).toEqual(flattenForBanks(merged(), ['brou', 'itau']))
  })

  it('con tarjetas elegidas, la fila de marca respeta el tipo de tarjeta', async () => {
    const { flattenForCards } = await load()
    const credit = flattenForCards(merged(), ['brou_credit'], { brandOnly: true })
    expect(credit.filter(i => i.brandOnly).map(i => i.brandId)).toEqual(['kingui-sin-mapa'])
    const debit = flattenForCards(merged(), ['brou_debit'], { brandOnly: true })
    expect(debit.some(i => i.brandOnly)).toBe(false)
  })
})

describe('cada nivel de producto es una oferta aparte', () => {
  it('un par de Bankos sólo crédito aparece con la tarjeta de débito si la otra fuente trae esa oferta', async () => {
    const { flattenForCards } = await load()
    const before = flattenForCards(bankos(), ['itau_debit'])
    expect(before.some(i => i.brandId === 'cadena')).toBe(false)
    const after = flattenForCards(mergedLevels(), ['itau_debit'])
    const chain = after.filter(i => i.brandId === 'cadena')
    expect(chain).toHaveLength(4)
    const bank = chain[0]!.banks.find(b => b.bankId === 'itau')!
    expect(bank.matchedKinds).toEqual(['debit'])
    expect(bank.offerKinds).toEqual(['debit'])
    // La frase de Bankos no se toca: sigue siendo sólo de crédito.
    expect(bank.creditDescription).toBe('15% con crédito Itaú')
    expect(bank.debitDescription).toBeNull()
  })

  it('las ofertas viajan una vez por marca, compactas, una por nivel y por tipo', async () => {
    const { brandFactsFor } = await load()
    const facts = brandFactsFor(mergedLevels(), ['kingui-niveles'], ['itau'])
    const offers = facts['kingui-niveles']!.offers!
    expect(offers.map(o => [o.kind, o.percentage, o.productIds])).toEqual([
      ['credit', 15, ['itau-credito']],
      ['credit', 25, ['itau-master-black']],
      ['debit', 25, ['itau-pb-debito']],
    ])
    expect(new Set(offers.map(o => o.id)).size).toBe(3)
    for (const o of offers) {
      expect(o).toMatchObject({ bankId: 'itau', endsAt: '2026-12-24', cap: 'Tope de $500 por mes' })
      // Lo pesado no viaja en la lista.
      expect(o).not.toHaveProperty('conditions')
      expect(o).not.toHaveProperty('text')
      expect(o).not.toHaveProperty('history')
      expect(o).not.toHaveProperty('termsUrl')
    }
  })

  it('los datos de la marca: opiniones con su cantidad, precio y fecha; el logo ajeno no viaja', async () => {
    const { brandFactsFor } = await load()
    const facts = brandFactsFor(mergedLevels(), ['kingui-niveles', 'solo', 'no-existe'], ['itau'])
    expect(facts['kingui-niveles']).toMatchObject({
      reviews: { rating: 4.6, count: 320 },
      priceLevel: 2,
      firstSeenAt: '2026-12-10',
    })
    expect(facts['kingui-niveles']).not.toHaveProperty('logoUrl')
    expect(facts).not.toHaveProperty('no-existe')
  })

  it('el logo sale del job de logos, y sólo si es del bucket propio', async () => {
    const { brandFactsFor } = await load()
    const own = 'https://fotos.cambio-uruguay.com/logos/ki/0123456789abcdef.png'
    const logos = new Map([
      ['kingui-niveles', own],
      ['solo', 'https://cdninstagram.com/ajeno.jpg'],
    ])
    const facts = brandFactsFor(mergedLevels(), ['kingui-niveles', 'solo'], ['itau'], logos)
    expect(facts['kingui-niveles']?.logoUrl).toBe(own)
    expect(facts.solo?.logoUrl).toBeUndefined()
  })

  it('sólo viajan las ofertas de los emisores pedidos', async () => {
    const { brandFactsFor } = await load()
    const facts = brandFactsFor(mergedLevels(), ['kingui-niveles'], ['brou'])
    expect(facts['kingui-niveles']?.offers).toBeUndefined()
  })

  it('el catálogo de productos sale con los ids de emisor del sitio y sin emisores ajenos', async () => {
    const { sourceProducts } = await import('../../utils/discountCatalog')
    expect(sourceProducts(kinguiWithLevels().products)).toEqual([
      { id: 'itau-credito', bankId: 'itau', kind: 'credit', name: 'Internacional' },
      { id: 'itau-master-black', bankId: 'itau', kind: 'credit', name: 'Mastercard Black' },
      { id: 'itau-pb-debito', bankId: 'itau', kind: 'debit', name: 'Visa Infinite débito' },
    ])
    expect(sourceProducts(null)).toEqual([])
  })
})

describe('condiciones de una marca: cada fuente por separado', () => {
  it('una marca que sólo publica la otra fuente no trae frase de Bankos', async () => {
    const { brandOffersDetail } = await load()
    const detail = brandOffersDetail(mergedLevels(), 'kingui-niveles')!
    expect(detail.brandName).toBe('Niveles')
    expect(detail.issuers).toHaveLength(1)
    const issuer = detail.issuers[0]!
    expect(issuer).toMatchObject({ bankId: 'itau', bankName: 'Itaú', bankos: null })
    expect(issuer.offers).toHaveLength(3)
    expect(issuer.offers[0]).toMatchObject({
      text: 'Hasta 25% con tarjetas Itaú',
      conditions: ['Tope de $500 por mes', 'No acumulable'],
      endsAt: '2026-12-24',
      scopeResolved: true,
      // Sólo se enlaza una dirección web.
      termsUrl: null,
    })
  })

  it('cuando las dos fuentes publican el par, van las dos y ninguna pisa a la otra', async () => {
    const { brandOffersDetail } = await load()
    const issuer = brandOffersDetail(mergedLevels(), 'cadena')!.issuers.find(
      i => i.bankId === 'itau'
    )!
    expect(issuer.bankos).toEqual({ credit: '15% con crédito Itaú', debit: null, days: null })
    expect(issuer.offers).toHaveLength(1)
    expect(issuer.offers[0]).toMatchObject({
      kind: 'debit',
      percentage: 20,
      text: '20% con débito premium',
      termsUrl: 'https://www.itau.com.uy/bases',
    })
  })

  it('un alcance que no se pudo ubicar lo dice', async () => {
    const { brandOffersDetail } = await load()
    const data = kingui()
    data.brands.push({
      ...data.brands[3]!,
      id: 'kingui-alcance',
      name: 'Alcance',
      points: [MVD],
      offers: [offer({ sourceId: 'brou:alcance', branchScope: 'Sucursal Tres Cruces' })],
    })
    const detail = brandOffersDetail(
      mergeDiscountSources(bankos(), data, { today: TODAY }).data,
      'kingui-alcance'
    )!
    expect(detail.issuers[0]!.offers[0]).toMatchObject({
      branchScope: 'Sucursal Tres Cruces',
      scopeResolved: false,
    })
  })

  it('una marca que no existe devuelve null', async () => {
    const { brandOffersDetail } = await load()
    expect(brandOffersDetail(mergedLevels(), 'no-existe')).toBeNull()
  })
})
